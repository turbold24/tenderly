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
import { parseClock } from "@/lib/import/fields";
import type { Dataset } from "@/lib/import/validate";
import { supplierIdentity } from "@/lib/suppliers";
import { CORE_RULE_IDS, isNotApplicable } from "./core";
import { RULES, workingDaysBetween } from "./rules";
import {
  type BlacklistFact,
  type BudgetLineFact,
  categoryYearKey,
  type ContractFact,
  type Corpus,
  type CorpusContract,
  EMPTY_CORPUS,
  type ProgressFact,
  type ProjectFacts,
  type Rule,
  type SignalResult,
  type TenderFact,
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
    fiscalYear: facts.fiscalYear,
    budgetLines: only(facts.budgetLines),
    tenders: only(facts.tenders),
    contracts: only(facts.contracts),
    progressReports: only(facts.progressReports),
    search: facts.search,
  };
}

/** 1 or 0.5 when FIRED, 0 when NOT_FIRED, null when the rule could not be computed. */
function indicatorScore(outcome: { status: string; score?: 0.5 | 1 }, rule: Rule): number | null {
  if (rule.indicator === null && !CORE_RULE_IDS.has(rule.id)) return null;
  if (outcome.status === "NOT_COMPUTABLE") return null;
  if (outcome.status !== "FIRED") return 0;
  // A rule sets 0.5 only where the workbook gives that indicator a middle
  // condition (column I). Most legal-violation indicators have none and so
  // score 1, but G1.9 does have one, so the kind is not used to clamp here.
  return outcome.score ?? 1;
}

export function evaluateProject(
  facts: ProjectFacts,
  asOfDate: Date,
  rules: readonly Rule[] = RULES,
  corpora: { all: Corpus; verified: Corpus } = { all: EMPTY_CORPUS, verified: EMPTY_CORPUS },
): SignalResult[] {
  const usable = filterFacts(facts, ["VERIFIED", "UNVERIFIED"]);
  const verifiedOnly = filterFacts(facts, ["VERIFIED"]);
  return rules.map((rule) => {
    const outcome = rule.evaluate(usable, asOfDate, corpora.all);
    const decided = outcome.status !== "NOT_COMPUTABLE";
    const basedOnUnverified =
      decided && rule.evaluate(verifiedOnly, asOfDate, corpora.verified).status !== outcome.status;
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
      indicator: rule.indicator,
      indicatorScore: indicatorScore(outcome, rule),
      notApplicable: outcome.status === "NOT_COMPUTABLE" && isNotApplicable(outcome.reason, usable),
      basedOnUnverified,
      unverifiedSourceIds,
    };
  });
}

/** Signals for every project in an imported dataset. */
export function computeSignals(dataset: Dataset, asOfDate: Date): SignalResult[] {
  const all = factsFromDataset(dataset);
  // The blacklist is a published list, not a per-project fact: it has no
  // verification status and is the same in both corpora.
  const blacklist: BlacklistFact[] = dataset.blacklist.map((b) => ({
    supplierRegister: b.supplierRegister,
    supplierName: b.supplierName,
    startsAt: requiredDate(b.startsAt),
    endsAt: optionalDate(b.endsAt),
    reason: b.reason ?? null,
    sourceDocumentId: b.sourceDocumentId,
    sourcePage: b.sourcePage ?? null,
  }));
  const corpora = {
    all: buildCorpus(all, ["VERIFIED", "UNVERIFIED"], blacklist),
    verified: buildCorpus(all, ["VERIFIED"], blacklist),
  };
  return all.flatMap((facts) => evaluateProject(facts, asOfDate, RULES, corpora));
}

// ------------------------------------------------------------- the corpus

/**
 * What the rules that compare a project with the rest of the dataset need.
 * Built from the same facts the project rules see, filtered to the same
 * verification statuses, so a corpus never carries a row the rule itself
 * would have dropped.
 */
export function buildCorpus(
  projects: ProjectFacts[],
  statuses: readonly string[],
  blacklistRows: BlacklistFact[] = [],
): Corpus {
  const windows = new Map<string, number[]>();
  const contractsBySupplier = new Map<string, CorpusContract[]>();
  const contractsByCategoryYear = new Map<string, CorpusContract[]>();

  for (const project of projects) {
    for (const tender of project.tenders) {
      if (!statuses.includes(tender.verificationStatus)) continue;
      const { method, publishedAt, openedAt } = tender;
      if (method === null || publishedAt === null || openedAt === null) continue;
      if (openedAt.getTime() < publishedAt.getTime()) continue;
      const list = windows.get(method);
      const days = workingDaysBetween(publishedAt, openedAt);
      if (list) list.push(days);
      else windows.set(method, [days]);
    }
    const tenderById = new Map(project.tenders.map((t) => [t.id, t]));
    for (const contract of project.contracts) {
      if (!statuses.includes(contract.verificationStatus)) continue;
      // The category and the buyer come from the tender the contract names;
      // an unlinked contract has neither, and joins no group.
      const tender = contract.tenderId === null ? undefined : tenderById.get(contract.tenderId);
      const row: CorpusContract = {
        projectId: project.projectId,
        supplierKey: contract.supplierKey,
        category: tender?.category ?? null,
        procuringEntity: tender?.procuringEntity ?? null,
        fiscalYear: project.fiscalYear,
        amountMnt: contract.amountMnt,
        signedAt: contract.signedAt,
        endDate: contract.endDate,
        extendedEndDate: contract.extendedEndDate,
        handedOverAt: contract.handedOverAt,
        sourceDocumentId: contract.sourceDocumentId,
        sourcePage: contract.sourcePage,
        verificationStatus: contract.verificationStatus,
      };
      const mine = contractsBySupplier.get(contract.supplierKey) ?? [];
      mine.push(row);
      contractsBySupplier.set(contract.supplierKey, mine);
      if (row.category !== null) {
        const key = categoryYearKey(row.category, row.fiscalYear);
        const group = contractsByCategoryYear.get(key) ?? [];
        group.push(row);
        contractsByCategoryYear.set(key, group);
      }
    }
  }

  const biddingWindow = new Map<string, { median: number; count: number }>();
  for (const [method, days] of windows) {
    biddingWindow.set(method, { median: median(days), count: days.length });
  }
  for (const list of contractsBySupplier.values()) {
    // Oldest first, so "the supplier's earlier contracts" is a prefix of the list.
    list.sort((a, b) => (a.signedAt?.getTime() ?? 0) - (b.signedAt?.getTime() ?? 0));
  }
  const byRegister = new Map<string, BlacklistFact[]>();
  for (const row of blacklistRows) {
    const list = byRegister.get(row.supplierRegister) ?? [];
    list.push(row);
    byRegister.set(row.supplierRegister, list);
  }
  // `held` is what lets the rule tell "not on the list" from "we have no list".
  const blacklist = { held: blacklistRows.length > 0, byRegister };
  return { biddingWindow, contractsBySupplier, contractsByCategoryYear, blacklist };
}

/** The usual median: the middle value, or the mean of the two middle ones. */
export function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  const value = sorted.length % 2 === 1 ? sorted[middle] : ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2;
  return value ?? 0;
}

// ------------------------------------------------------- dataset → facts

export function factsFromDataset(dataset: Dataset): ProjectFacts[] {
  const bidsByTender = groupBy(dataset.bids, (b) => b.tenderId);
  const complaintsByTender = groupBy(dataset.complaints, (c) => c.tenderId);
  const tenders: (TenderFact & { projectId: string })[] = dataset.tenders.map((t) => ({
    projectId: t.projectId,
    id: t.id,
    procuringEntity: t.procuringEntity,
    category: t.category?.trim() || null,
    budgetAmountMnt: optionalBigInt(t.budgetAmountMnt),
    bidListStatus: t.bidListStatus,
    reportedBidderCount: t.reportedBidderCount ?? null,
    method: t.method?.trim() || null,
    publishedAt: optionalDate(t.publishedAt),
    openedAt: optionalDate(t.openedAt),
    awardedAt: optionalDate(t.awardedAt),
    awardNoticePublishedAt: optionalDate(t.awardNoticePublishedAt),
    complaintSearchStatus: t.complaintSearchStatus ?? "NOT_SEARCHED",
    status: t.status,
    deadlineExtensionCount: t.deadlineExtensionCount ?? null,
    documentsAmendedAt: optionalDate(t.documentsAmendedAt),
    evaluationExtended: t.evaluationExtended ?? null,
    awardNoticeSearchStatus: t.awardNoticeSearchStatus ?? "NOT_SEARCHED",
    retenderOfId: t.retenderOfId ?? null,
    bidDeadlineAt: optionalDate(t.bidDeadlineAt),
    openedMinutes: t.openedTime ? parseClock(t.openedTime) : null,
    cancellationReasonSearchStatus: t.cancellationReasonSearchStatus ?? "NOT_SEARCHED",
    sourceDocumentId: t.sourceDocumentId,
    verificationStatus: t.verificationStatus,
    bids: (bidsByTender.get(t.id) ?? []).map((b) => ({
      supplierName: b.supplierName,
      ...bidIdentity(b),
      priceMnt: optionalBigInt(b.priceMnt),
      evaluationStatus: b.evaluationStatus,
      isWinner: b.isWinner,
      sourceDocumentId: b.sourceDocumentId,
    })),
    complaints: (complaintsByTender.get(t.id) ?? []).map((c) => ({
      filedAt: requiredDate(c.filedAt),
      resolvedAt: optionalDate(c.resolvedAt),
      outcome: c.outcome ?? "UNKNOWN",
      sourceDocumentId: c.sourceDocumentId,
      sourcePage: c.sourcePage ?? null,
    })),
  }));
  const budgetLines = groupBy(dataset.budgetLines, (b) => b.projectId);
  const tendersByProject = groupBy(tenders, (t) => t.projectId);
  const contracts = groupBy(dataset.contracts, (c) => c.projectId);
  const reports = groupBy(dataset.progressReports, (r) => r.projectId);

  return dataset.projects.map((p) => ({
    projectId: p.id,
    fiscalYear: p.fiscalYear,
    budgetLines: (budgetLines.get(p.id) ?? []).map(toBudgetLineFact),
    tenders: (tendersByProject.get(p.id) ?? []).map(({ projectId: _, ...t }) => t),
    contracts: (contracts.get(p.id) ?? []).map(toContractFact),
    progressReports: (reports.get(p.id) ?? []).map(toProgressFact),
    search: {
      tender: p.tenderSearchStatus,
      contract: p.contractSearchStatus,
      progress: p.progressSearchStatus,
    },
  }));
}

function bidIdentity(b: Prisma.BidCreateManyInput): { supplierKey: string; supplierSimilarKey: string } {
  const identity = supplierIdentity({ supplierRegister: b.supplierRegister ?? null, supplierName: b.supplierName });
  return { supplierKey: identity.key, supplierSimilarKey: identity.similarKey };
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
    supplierKey: supplierIdentity({
      supplierRegister: c.supplierRegister ?? null,
      supplierName: c.supplierName,
    }).key,
    supplierRegister: c.supplierRegister ?? null,
    registerByName: (c.registerSourceDocumentId ?? null) !== null,
    amountMnt: BigInt(c.amountMnt),
    signedAt: optionalDate(c.signedAt),
    startDate: optionalDate(c.startDate),
    endDate: optionalDate(c.endDate),
    extendedEndDate: optionalDate(c.extendedEndDate),
    extensionCount: c.extensionCount ?? null,
    supplierChanged: c.supplierChanged ?? null,
    supplierFoundedAt: optionalDate(c.supplierFoundedAt),
    handedOverAt: optionalDate(c.handedOverAt),
    handoverSearchStatus: c.handoverSearchStatus ?? "NOT_SEARCHED",
    sourceDocumentId: c.sourceDocumentId,
    sourcePage: c.sourcePage ?? null,
    verificationStatus: c.verificationStatus,
  };
}

function toProgressFact(r: Prisma.ProgressReportCreateManyInput): ProgressFact {
  return {
    reportDate: requiredDate(r.reportDate),
    fundsPaid: r.percent > 0,
    paidAmountMnt: optionalBigInt(r.paidAmountMnt),
    yearBudgetAmountMnt: optionalBigInt(r.yearBudgetAmountMnt),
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
