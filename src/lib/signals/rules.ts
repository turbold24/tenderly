/**
 * The project signal rules (SPEC.md, "Signals", plus rules 5-8 below). Each sees one project's facts
 * with REJECTED rows already removed (engine.ts) and returns FIRED,
 * NOT_FIRED or NOT_COMPUTABLE plus the values it used.
 *
 * A project can have several tenders and contracts. Per-item results are
 * combined as: any FIRED → FIRED; else any NOT_COMPUTABLE → NOT_COMPUTABLE;
 * else NOT_FIRED. A NOT_FIRED never hides an item that could not be computed.
 */
import { formatIsoDate } from "@/lib/dates";
import type { SignalStatus } from "@/generated/prisma/enums";
import { SIGNAL_CONFIG } from "./config";
import type {
  BudgetLineFact,
  ContractFact,
  Evidence,
  Json,
  ProgressFact,
  ProjectFacts,
  Rule,
  RuleOutcome,
  TenderFact,
} from "./types";

const DAY_MS = 24 * 60 * 60 * 1000;

const iso = (d: Date | null): string | null => (d === null ? null : formatIsoDate(d));

function notComputable(reason: string, inputs: RuleOutcome["inputs"], evidence: Evidence[]): RuleOutcome {
  return { status: "NOT_COMPUTABLE", reason, inputs, evidence };
}

/** Combines per-item statuses; the first NOT_COMPUTABLE item gives the reason. */
function combine(items: { status: SignalStatus; reason: string | null }[]): {
  status: SignalStatus;
  reason: string | null;
} {
  if (items.some((i) => i.status === "FIRED")) return { status: "FIRED", reason: null };
  const blocked = items.find((i) => i.status === "NOT_COMPUTABLE");
  if (blocked) return { status: "NOT_COMPUTABLE", reason: blocked.reason };
  return { status: "NOT_FIRED", reason: null };
}

const budgetEvidence = (b: BudgetLineFact): Evidence => ({
  table: "budget_lines",
  ref: `${b.kind} ${b.amountScope} ${b.budgetLevel} ${formatIsoDate(b.decidedAt)}`,
  sourceDocumentId: b.sourceDocumentId,
  sourcePage: b.sourcePage,
  verificationStatus: b.verificationStatus,
});

const tenderEvidence = (t: TenderFact): Evidence => ({
  table: "tenders",
  ref: t.id,
  sourceDocumentId: t.sourceDocumentId,
  sourcePage: null,
  verificationStatus: t.verificationStatus,
});

const contractEvidence = (c: ContractFact): Evidence => ({
  table: "contracts",
  ref: c.tenderId ?? c.supplierName,
  sourceDocumentId: c.sourceDocumentId,
  sourcePage: c.sourcePage,
  verificationStatus: c.verificationStatus,
});

const reportEvidence = (r: ProgressFact): Evidence => ({
  table: "progress_reports",
  ref: formatIsoDate(r.reportDate),
  sourceDocumentId: r.sourceDocumentId,
  sourcePage: r.sourcePage,
  verificationStatus: r.verificationStatus,
});

/** "Latest progress report" always means the one with the greatest reportDate. */
function latestReport(reports: ProgressFact[]): ProgressFact | null {
  let latest: ProgressFact | null = null;
  for (const r of reports) {
    if (latest === null || r.reportDate.getTime() > latest.reportDate.getTime()) latest = r;
  }
  return latest;
}

// ------------------------------------------------------------------- rule 1

/**
 * tender-unverified (DATA_GAP): the project has a budget line but no tender
 * with verificationStatus VERIFIED. The unverified tenders are what the rule
 * reports, not what it rests on, so only budget lines are its evidence.
 */
export const tenderUnverified: Rule = {
  id: "tender-unverified",
  version: 1,
  category: "DATA_GAP",
  evaluate(facts) {
    const verified = facts.tenders.filter((t) => t.verificationStatus === "VERIFIED");
    const inputs = {
      budgetLineCount: facts.budgetLines.length,
      tenders: facts.tenders.map((t) => ({ tenderId: t.id, verificationStatus: t.verificationStatus })),
    };
    if (verified.length > 0) {
      return { status: "NOT_FIRED", reason: null, inputs, evidence: verified.map(tenderEvidence) };
    }
    if (facts.budgetLines.length === 0) return notComputable("no_budget_line", inputs, []);
    return { status: "FIRED", reason: null, inputs, evidence: facts.budgetLines.map(budgetEvidence) };
  },
};

// ------------------------------------------------------------------- rule 2

/**
 * progress-stale (DATA_GAP): a contract has started (startDate <= asOfDate)
 * and is not handed over, and the latest progress report is missing or older
 * than progressStaleDays before asOfDate. Uses report dates only, never the
 * percent.
 */
export const progressStale: Rule = {
  id: "progress-stale",
  version: 1,
  category: "DATA_GAP",
  evaluate(facts, asOfDate) {
    const staleBefore = new Date(asOfDate.getTime() - SIGNAL_CONFIG.progressStaleDays * DAY_MS);
    const latest = latestReport(facts.progressReports);
    const contracts = facts.contracts.map((c) => ({ contract: c, state: workState(c, asOfDate) }));
    const active = contracts.filter((c) => c.state === "active").map((c) => c.contract);

    const inputs = {
      asOfDate: formatIsoDate(asOfDate),
      staleAfterDays: SIGNAL_CONFIG.progressStaleDays,
      staleBefore: formatIsoDate(staleBefore),
      latestReportDate: iso(latest?.reportDate ?? null),
      contracts: contracts.map(({ contract: c, state }) => ({
        tenderId: c.tenderId,
        supplierName: c.supplierName,
        startDate: iso(c.startDate),
        handedOverAt: iso(c.handedOverAt),
        state,
      })),
    };

    if (facts.contracts.length === 0) return notComputable("no_contract", inputs, []);

    if (active.length === 0) {
      const evidence = facts.contracts.map(contractEvidence);
      // Work may have started on a contract whose start date we do not know.
      if (contracts.some((c) => c.state === "start_unknown")) {
        return notComputable("no_start_date", inputs, evidence);
      }
      return { status: "NOT_FIRED", reason: null, inputs, evidence };
    }

    const evidence = [...active.map(contractEvidence), ...(latest ? [reportEvidence(latest)] : [])];
    const stale = latest === null || latest.reportDate.getTime() < staleBefore.getTime();
    return { status: stale ? "FIRED" : "NOT_FIRED", reason: null, inputs, evidence };
  },
};

function workState(c: ContractFact, asOfDate: Date): "handed_over" | "start_unknown" | "not_started" | "active" {
  if (c.handedOverAt !== null) return "handed_over";
  if (c.startDate === null) return "start_unknown";
  if (c.startDate.getTime() > asOfDate.getTime()) return "not_started";
  return "active";
}

// ------------------------------------------------------------------- rule 3

/**
 * weak-competition-near-budget (ATTENTION), per tender: bidListStatus is
 * COMPLETE, exactly one bid is VALID, and contract / tender budget is at
 * least nearBudgetPercent. UNKNOWN bids never count as valid; zero valid bids
 * does not fire. The ratio is compared exactly in integers.
 */
export const weakCompetitionNearBudget: Rule = {
  id: "weak-competition-near-budget",
  version: 1,
  category: "ATTENTION",
  evaluate(facts) {
    const threshold = SIGNAL_CONFIG.nearBudgetPercent;
    if (facts.tenders.length === 0) {
      return notComputable("no_tender", { thresholdPercent: threshold, tenders: [] }, []);
    }
    const unlinked = facts.contracts.filter((c) => c.tenderId === null);
    const evidence: Evidence[] = [];
    const items = facts.tenders.map((tender) => {
      const linked = facts.contracts.filter((c) => c.tenderId === tender.id);
      const result = competitionForTender(tender, linked, unlinked, threshold);
      evidence.push(tenderEvidence(tender), ...result.contracts.map(contractEvidence));
      return result;
    });
    const { status, reason } = combine(items);
    return {
      status,
      reason,
      inputs: { thresholdPercent: threshold, tenders: items.map((i) => i.inputs) },
      evidence,
    };
  },
};

function competitionForTender(
  tender: TenderFact,
  linked: ContractFact[],
  unlinked: ContractFact[],
  threshold: number,
): { status: SignalStatus; reason: string | null; contracts: ContractFact[]; inputs: { [key: string]: Json } } {
  const validBids = tender.bids.filter((b) => b.evaluationStatus === "VALID").length;
  const base = {
    tenderId: tender.id,
    bidListStatus: tender.bidListStatus,
    reportedBidderCount: tender.reportedBidderCount,
    validBidCount: validBids,
    tenderBudgetMnt: tender.budgetAmountMnt?.toString() ?? null,
  };
  const done = (status: SignalStatus, reason: string | null, contracts: ContractFact[], extra: { [key: string]: Json } = {}) => ({
    status,
    reason,
    contracts,
    inputs: { ...base, ...extra, status, reason },
  });

  if (tender.bidListStatus !== "COMPLETE") return done("NOT_COMPUTABLE", "bid_list_not_complete", []);
  if (validBids !== 1) return done("NOT_FIRED", null, []);
  if (linked.length > 1) return done("NOT_COMPUTABLE", "multiple_contracts", linked);
  if (linked.length === 0) {
    return unlinked.length > 0
      ? done("NOT_COMPUTABLE", "ambiguous_contract_link", unlinked)
      : done("NOT_COMPUTABLE", "no_contract", []);
  }
  // A contract without a tender link might belong to this tender too.
  if (unlinked.length > 0) return done("NOT_COMPUTABLE", "ambiguous_contract_link", [...linked, ...unlinked]);

  const contract = linked[0]!;
  const budget = tender.budgetAmountMnt;
  if (budget === null || budget <= 0n) return done("NOT_COMPUTABLE", "no_tender_budget", linked);

  const amount = contract.amountMnt;
  const fired = amount * 100n >= budget * BigInt(threshold);
  // Rounded down to 0.1 %, so the shown figure never crosses the threshold
  // in the wrong direction.
  const ratioPercent = Number((amount * 1000n) / budget) / 10;
  return done(fired ? "FIRED" : "NOT_FIRED", null, linked, {
    contractAmountMnt: amount.toString(),
    ratioPercent,
  });
}

// ------------------------------------------------------------------- rule 4

/**
 * possibly-overdue (DATA_GAP), per contract: the effective end date
 * (extendedEndDate ?? endDate) is before asOfDate and no handover is
 * recorded. The only evidence is a missing handover act, so this is a data
 * gap, never a finding that the work is late or unfinished (the rule ID is
 * internal and never shown).
 *
 * Its status never depends on progress: our progress rows are financial
 * execution, so 100 % means this year's money was paid, not that the work is
 * finished. As a supporting fact only, it lists financing reports that prove
 * money was paid after the end date (see fundingAfterEnd); they never change
 * the status or the category.
 */
export const possiblyOverdue: Rule = {
  id: "possibly-overdue",
  version: 2, // v1 was ATTENTION and had no supporting facts
  category: "DATA_GAP",
  evaluate(facts, asOfDate) {
    if (facts.contracts.length === 0) {
      return notComputable("no_contract", { asOfDate: formatIsoDate(asOfDate), contracts: [] }, []);
    }
    const items = facts.contracts.map((c) => {
      const effectiveEnd = c.extendedEndDate ?? c.endDate;
      let status: SignalStatus;
      let reason: string | null = null;
      if (c.handedOverAt !== null) status = "NOT_FIRED";
      else if (effectiveEnd === null) {
        status = "NOT_COMPUTABLE";
        reason = "no_end_date";
      } else status = effectiveEnd.getTime() < asOfDate.getTime() ? "FIRED" : "NOT_FIRED";
      const funding = status === "FIRED" && effectiveEnd !== null ? fundingAfterEnd(facts.progressReports, effectiveEnd) : [];
      return {
        status,
        reason,
        inputs: {
          tenderId: c.tenderId,
          supplierName: c.supplierName,
          endDate: iso(c.endDate),
          extendedEndDate: iso(c.extendedEndDate),
          effectiveEndDate: iso(effectiveEnd),
          handedOverAt: iso(c.handedOverAt),
          status,
          reason,
          fundingReportsAfterEnd: funding.map((r) => ({
            reportDate: formatIsoDate(r.reportDate),
            sourceDocumentId: r.sourceDocumentId,
            sourcePage: r.sourcePage,
            verificationStatus: r.verificationStatus,
          })),
        },
      };
    });
    const { status, reason } = combine(items);
    return {
      status,
      reason,
      inputs: { asOfDate: formatIsoDate(asOfDate), contracts: items.map((i) => i.inputs) },
      evidence: facts.contracts.map(contractEvidence),
    };
  },
};

/**
 * Financing reports that prove money was paid after the contract ended. A
 * report's percent is the cumulative share of its calendar year's budget
 * paid by reportDate, so it proves a payment after the end date only when
 * something was paid (percent > 0) and that year began after the end date.
 * A report later in the same year as the end date proves nothing: the money
 * may have been paid before the end date.
 */
export function fundingAfterEnd(reports: ProgressFact[], effectiveEnd: Date): ProgressFact[] {
  return reports
    .filter((r) => r.fundsPaid && effectiveEnd.getTime() < Date.UTC(r.reportDate.getUTCFullYear(), 0, 1))
    .sort((a, b) => a.reportDate.getTime() - b.reportDate.getTime());
}

// ------------------------------------------------------------------- rule 5

/** Case and spacing folded, so "…  Арга" and "… арга" name the same method. */
const foldMethod = (method: string): string => method.toLowerCase().replace(/\s+/g, " ").trim();

const MIN_WORKING_DAYS = new Map(
  Object.entries(SIGNAL_CONFIG.minBiddingWorkingDays).map(([method, days]) => [foldMethod(method), days]),
);

/**
 * Monday-to-Friday dates after `from`, up to and including `to` (UTC dates).
 * Public holidays are not excluded: the sheet has no holiday calendar, so a
 * window over a holiday counts a little long, never short.
 */
export function workingDaysBetween(from: Date, to: Date): number {
  let count = 0;
  for (let t = from.getTime() + DAY_MS; t <= to.getTime(); t += DAY_MS) {
    const weekday = new Date(t).getUTCDay();
    if (weekday !== 0 && weekday !== 6) count += 1;
  }
  return count;
}

/**
 * short-bidding-window (ATTENTION), per tender: fewer working days from
 * publishedAt to openedAt than the minimum for the tender's procurement
 * method (config.ts). Not computable without both dates, when the opening
 * is dated before the publication (a data error, not a short window), when
 * the method is not recorded, or when no minimum is set for that method:
 * one threshold for every method would be wrong, so none is guessed.
 */
export const shortBiddingWindow: Rule = {
  id: "short-bidding-window",
  version: 2,
  category: "ATTENTION",
  evaluate(facts) {
    if (facts.tenders.length === 0) return notComputable("no_tender", { tenders: [] }, []);
    const items = facts.tenders.map((t) => {
      let status: SignalStatus;
      let reason: string | null = null;
      let days: number | null = null;
      let workingDays: number | null = null;
      const minWorkingDays = t.method === null ? null : (MIN_WORKING_DAYS.get(foldMethod(t.method)) ?? null);
      if (t.publishedAt === null || t.openedAt === null) {
        status = "NOT_COMPUTABLE";
        reason = "no_tender_dates";
      } else if (t.openedAt.getTime() < t.publishedAt.getTime()) {
        status = "NOT_COMPUTABLE";
        reason = "tender_dates_inconsistent";
      } else if (t.method === null) {
        status = "NOT_COMPUTABLE";
        reason = "no_tender_method";
      } else if (minWorkingDays === null) {
        status = "NOT_COMPUTABLE";
        reason = "no_method_minimum";
      } else {
        days = Math.floor((t.openedAt.getTime() - t.publishedAt.getTime()) / DAY_MS);
        workingDays = workingDaysBetween(t.publishedAt, t.openedAt);
        status = workingDays < minWorkingDays ? "FIRED" : "NOT_FIRED";
      }
      return {
        status,
        reason,
        inputs: {
          tenderId: t.id,
          method: t.method,
          publishedAt: iso(t.publishedAt),
          openedAt: iso(t.openedAt),
          days,
          workingDays,
          minWorkingDays,
          status,
          reason,
        },
      };
    });
    const { status, reason } = combine(items);
    return { status, reason, inputs: { tenders: items.map((i) => i.inputs) }, evidence: facts.tenders.map(tenderEvidence) };
  },
};

// ---------------------------------------------------------- rules 6 and 7

type LinkedContract = { contract: ContractFact; tender: TenderFact | null; reason: string | null };

/**
 * Each contract with the tender it names. A contract is compared with a
 * tender only through its own tenderId, and only when it is that tender's
 * single contract: several contracts on one tender may be lots, and neither
 * their amounts nor their dates can be set against the whole tender.
 */
function linkContracts(facts: ProjectFacts): LinkedContract[] {
  return facts.contracts.map((contract) => {
    if (contract.tenderId === null) return { contract, tender: null, reason: "no_tender_link" };
    const tender = facts.tenders.find((t) => t.id === contract.tenderId) ?? null;
    if (tender === null) return { contract, tender: null, reason: "no_tender_link" };
    const siblings = facts.contracts.filter((c) => c.tenderId === contract.tenderId).length;
    return siblings > 1 ? { contract, tender, reason: "multiple_contracts" } : { contract, tender, reason: null };
  });
}

function linkedEvidence(links: LinkedContract[]): Evidence[] {
  const tenders = new Map(links.flatMap((l) => (l.tender ? [[l.tender.id, l.tender] as const] : [])));
  return [...links.map((l) => contractEvidence(l.contract)), ...[...tenders.values()].map(tenderEvidence)];
}

/**
 * contract-above-tender-budget (ATTENTION), per contract: the contract
 * amount is greater than the budget of the tender it names. Equal amounts do
 * not fire.
 */
export const contractAboveTenderBudget: Rule = {
  id: "contract-above-tender-budget",
  version: 1,
  category: "ATTENTION",
  evaluate(facts) {
    if (facts.contracts.length === 0) return notComputable("no_contract", { contracts: [] }, []);
    const links = linkContracts(facts);
    const items = links.map(({ contract: c, tender, reason: linkReason }) => {
      const budget = tender?.budgetAmountMnt ?? null;
      let status: SignalStatus;
      let reason = linkReason;
      if (reason !== null) status = "NOT_COMPUTABLE";
      else if (budget === null || budget <= 0n) {
        status = "NOT_COMPUTABLE";
        reason = "no_tender_budget";
      } else status = c.amountMnt > budget ? "FIRED" : "NOT_FIRED";
      return {
        status,
        reason,
        inputs: {
          tenderId: c.tenderId,
          supplierName: c.supplierName,
          contractAmountMnt: c.amountMnt.toString(),
          tenderBudgetMnt: budget?.toString() ?? null,
          differenceMnt: budget === null ? null : (c.amountMnt - budget).toString(),
          status,
          reason,
        },
      };
    });
    const { status, reason } = combine(items);
    return { status, reason, inputs: { contracts: items.map((i) => i.inputs) }, evidence: linkedEvidence(links) };
  },
};

/**
 * contract-before-tender-opening (ATTENTION), per contract: the contract is
 * dated (signedAt) before the opening date of the tender it names. This can
 * also mean the contract is linked to the wrong tender or a date was entered
 * wrongly; the wording says so.
 */
export const contractBeforeTenderOpening: Rule = {
  id: "contract-before-tender-opening",
  version: 1,
  category: "ATTENTION",
  evaluate(facts) {
    if (facts.contracts.length === 0) return notComputable("no_contract", { contracts: [] }, []);
    const links = linkContracts(facts);
    const items = links.map(({ contract: c, tender, reason: linkReason }) => {
      const openedAt = tender?.openedAt ?? null;
      let status: SignalStatus;
      let reason = linkReason;
      if (reason !== null) status = "NOT_COMPUTABLE";
      else if (c.signedAt === null) {
        status = "NOT_COMPUTABLE";
        reason = "no_signed_date";
      } else if (openedAt === null) {
        status = "NOT_COMPUTABLE";
        reason = "no_opening_date";
      } else status = c.signedAt.getTime() < openedAt.getTime() ? "FIRED" : "NOT_FIRED";
      return {
        status,
        reason,
        inputs: { tenderId: c.tenderId, supplierName: c.supplierName, signedAt: iso(c.signedAt), openedAt: iso(openedAt), status, reason },
      };
    });
    const { status, reason } = combine(items);
    return { status, reason, inputs: { contracts: items.map((i) => i.inputs) }, evidence: linkedEvidence(links) };
  },
};

// ------------------------------------------------------------------- rule 8

/**
 * winner-not-lowest-bid (ATTENTION), per tender: the bid list is COMPLETE,
 * exactly one bid is marked winner, and some VALID bid is priced below it.
 * Only VALID bids are compared (an eliminated cheaper bid explains itself),
 * and every VALID bid must have a price: a missing price could be the lowest.
 * The lowest price is not always the award criterion, and the wording says so.
 */
export const winnerNotLowestBid: Rule = {
  id: "winner-not-lowest-bid",
  version: 1,
  category: "ATTENTION",
  evaluate(facts) {
    if (facts.tenders.length === 0) return notComputable("no_tender", { tenders: [] }, []);
    const items = facts.tenders.map((t) => {
      const winners = t.bids.filter((b) => b.isWinner);
      const valid = t.bids.filter((b) => b.evaluationStatus === "VALID");
      const winner = winners.length === 1 ? winners[0]! : null;
      let status: SignalStatus;
      let reason: string | null = null;
      let lowest: (typeof valid)[number] | null = null;
      if (t.bidListStatus !== "COMPLETE") {
        status = "NOT_COMPUTABLE";
        reason = "bid_list_not_complete";
      } else if (winners.length === 0) {
        status = "NOT_COMPUTABLE";
        reason = "no_winner";
      } else if (winner === null) {
        status = "NOT_COMPUTABLE";
        reason = "multiple_winners";
      } else if (winner.priceMnt === null || valid.some((b) => b.priceMnt === null)) {
        status = "NOT_COMPUTABLE";
        reason = "bid_price_missing";
      } else {
        for (const b of valid) if (lowest === null || b.priceMnt! < lowest.priceMnt!) lowest = b;
        status = lowest !== null && lowest.priceMnt! < winner.priceMnt ? "FIRED" : "NOT_FIRED";
      }
      return {
        status,
        reason,
        inputs: {
          tenderId: t.id,
          bidListStatus: t.bidListStatus,
          validBidCount: valid.length,
          winnerName: winner?.supplierName ?? null,
          winnerPriceMnt: winner?.priceMnt?.toString() ?? null,
          lowestValidName: lowest?.supplierName ?? null,
          lowestValidPriceMnt: lowest?.priceMnt?.toString() ?? null,
          status,
          reason,
        },
      };
    });
    const { status, reason } = combine(items);
    return { status, reason, inputs: { tenders: items.map((i) => i.inputs) }, evidence: facts.tenders.map(tenderEvidence) };
  },
};

export const RULES: readonly Rule[] = [
  tenderUnverified,
  progressStale,
  weakCompetitionNearBudget,
  possiblyOverdue,
  shortBiddingWindow,
  contractAboveTenderBudget,
  contractBeforeTenderOpening,
  winnerNotLowestBid,
];
