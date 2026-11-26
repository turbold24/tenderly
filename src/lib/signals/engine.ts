/**
 * Runs every rule for every project.
 *
 * - REJECTED tenders, budget lines, contracts and progress reports are
 *   removed before any rule runs (a rejected tender takes its bids with it).
 * - VERIFIED and UNVERIFIED rows both count. A FIRED or NOT_FIRED result is
 *   flagged basedOnUnverified when leaving the UNVERIFIED rows out would
 *   change its status; the flag carries the source documents of the
 *   UNVERIFIED rows in its evidence so the page can link them.
 */
import type { Prisma } from "@/generated/prisma/client";
import type { Dataset } from "@/lib/import/validate";
import { RULES } from "./rules";
import type {
  BudgetLineFact,
  ContractFact,
  ProgressFact,
  ProjectFacts,
  Rule,
  SignalResult,
  TenderFact,
} from "./types";

type Verifiable = { verificationStatus: string };

const keep =
  (statuses: readonly string[]) =>
  <T extends Verifiable>(rows: T[]): T[] =>
    rows.filter((r) => statuses.includes(r.verificationStatus));

function filterFacts(facts: ProjectFacts, statuses: readonly string[]): ProjectFacts {
  const only = keep(statuses);
  return {
    projectId: facts.projectId,
    budgetLines: only(facts.budgetLines),
    tenders: only(facts.tenders),
    contracts: only(facts.contracts),
    progressReports: only(facts.progressReports),
  };
}

export function evaluateProject(facts: ProjectFacts, asOfDate: Date, rules: readonly Rule[] = RULES): SignalResult[] {
  const usable = filterFacts(facts, ["VERIFIED", "UNVERIFIED"]);
  const verifiedOnly = filterFacts(facts, ["VERIFIED"]);
  return rules.map((rule) => {
    const outcome = rule.evaluate(usable, asOfDate);
    const decided = outcome.status !== "NOT_COMPUTABLE";
    const basedOnUnverified = decided && rule.evaluate(verifiedOnly, asOfDate).status !== outcome.status;
    const unverifiedSourceIds = basedOnUnverified
      ? [
          ...new Set(
            outcome.evidence
              .filter((e) => e.verificationStatus === "UNVERIFIED")
              .map((e) => e.sourceDocumentId),
          ),
        ]
      : [];
    return {
      ...outcome,
      projectId: facts.projectId,
      ruleId: rule.id,
      ruleVersion: rule.version,
      category: rule.category,
      basedOnUnverified,
      unverifiedSourceIds,
    };
  });
}

/** Signals for every project in an imported dataset. */
export function computeSignals(dataset: Dataset, asOfDate: Date): SignalResult[] {
  return factsFromDataset(dataset).flatMap((facts) => evaluateProject(facts, asOfDate));
}

// ------------------------------------------------------- dataset → facts

export function factsFromDataset(dataset: Dataset): ProjectFacts[] {
  const bidsByTender = groupBy(dataset.bids, (b) => b.tenderId);
  const tenders: (TenderFact & { projectId: string })[] = dataset.tenders.map((t) => ({
    projectId: t.projectId,
    id: t.id,
    budgetAmountMnt: optionalBigInt(t.budgetAmountMnt),
    bidListStatus: t.bidListStatus,
    reportedBidderCount: t.reportedBidderCount ?? null,
    method: t.method?.trim() || null,
    publishedAt: optionalDate(t.publishedAt),
    openedAt: optionalDate(t.openedAt),
    sourceDocumentId: t.sourceDocumentId,
    verificationStatus: t.verificationStatus,
    bids: (bidsByTender.get(t.id) ?? []).map((b) => ({
      supplierName: b.supplierName,
      priceMnt: optionalBigInt(b.priceMnt),
      evaluationStatus: b.evaluationStatus,
      isWinner: b.isWinner,
      sourceDocumentId: b.sourceDocumentId,
    })),
  }));
  const budgetLines = groupBy(dataset.budgetLines, (b) => b.projectId);
  const tendersByProject = groupBy(tenders, (t) => t.projectId);
  const contracts = groupBy(dataset.contracts, (c) => c.projectId);
  const reports = groupBy(dataset.progressReports, (r) => r.projectId);

  return dataset.projects.map((p) => ({
    projectId: p.id,
    budgetLines: (budgetLines.get(p.id) ?? []).map(toBudgetLineFact),
    tenders: (tendersByProject.get(p.id) ?? []).map(({ projectId: _, ...t }) => t),
    contracts: (contracts.get(p.id) ?? []).map(toContractFact),
    progressReports: (reports.get(p.id) ?? []).map(toProgressFact),
  }));
}

function toBudgetLineFact(b: Prisma.BudgetLineCreateManyInput): BudgetLineFact {
  return {
    kind: b.kind,
    amountScope: b.amountScope,
    budgetLevel: b.budgetLevel,
    amountMnt: BigInt(b.amountMnt),
    decidedAt: requiredDate(b.decidedAt),
    sourceDocumentId: b.sourceDocumentId,
    sourcePage: b.sourcePage ?? null,
    verificationStatus: b.verificationStatus,
  };
}

function toContractFact(c: Prisma.ContractCreateManyInput): ContractFact {
  return {
    tenderId: c.tenderId ?? null,
    supplierName: c.supplierName,
    amountMnt: BigInt(c.amountMnt),
    signedAt: optionalDate(c.signedAt),
    startDate: optionalDate(c.startDate),
    endDate: optionalDate(c.endDate),
    extendedEndDate: optionalDate(c.extendedEndDate),
    handedOverAt: optionalDate(c.handedOverAt),
    sourceDocumentId: c.sourceDocumentId,
    sourcePage: c.sourcePage ?? null,
    verificationStatus: c.verificationStatus,
  };
}

function toProgressFact(r: Prisma.ProgressReportCreateManyInput): ProgressFact {
  return {
    reportDate: requiredDate(r.reportDate),
    fundsPaid: r.percent > 0,
    sourceDocumentId: r.sourceDocumentId,
    sourcePage: r.sourcePage ?? null,
    verificationStatus: r.verificationStatus,
  };
}

function optionalDate(value: Date | string | null | undefined): Date | null {
  return value === null || value === undefined ? null : new Date(value);
}

function requiredDate(value: Date | string): Date {
  return new Date(value);
}

function optionalBigInt(value: bigint | number | null | undefined): bigint | null {
  return value === null || value === undefined ? null : BigInt(value);
}

function groupBy<T, K>(items: T[], key: (item: T) => K): Map<K, T[]> {
  const groups = new Map<K, T[]>();
  for (const item of items) {
    const k = key(item);
    const list = groups.get(k);
    if (list) list.push(item);
    else groups.set(k, [item]);
  }
  return groups;
}
