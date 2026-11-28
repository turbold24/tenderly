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
import {
  type BlacklistFact,
  type BudgetLineFact,
  categoryYearKey,
  type ComplaintFact,
  type ContractFact,
  type Corpus,
  type CorpusContract,
  type Evidence,
  type Json,
  type ProgressFact,
  type ProjectFacts,
  type Rule,
  type RuleOutcome,
  type TenderFact,
} from "./types";

const DAY_MS = 24 * 60 * 60 * 1000;

const iso = (d: Date | null): string | null => (d === null ? null : formatIsoDate(d));

function notComputable(reason: string, inputs: RuleOutcome["inputs"], evidence: Evidence[]): RuleOutcome {
  return { status: "NOT_COMPUTABLE", reason, inputs, evidence };
}

/** Reasons that say a step does not exist for the item, rather than that its data is missing. */
const STRUCTURAL_REASONS: ReadonlySet<string> = new Set(["single_bid"]);

/** Combines per-item statuses; the first NOT_COMPUTABLE item gives the reason. */
function combine(items: { status: SignalStatus; reason: string | null }[]): {
  status: SignalStatus;
  reason: string | null;
} {
  if (items.some((i) => i.status === "FIRED")) return { status: "FIRED", reason: null };
  // An item we lack the data for outranks one whose step does not exist
  // (`single_bid`): the project is then unknown, not "not applicable".
  const blocked =
    items.find((i) => i.status === "NOT_COMPUTABLE" && !STRUCTURAL_REASONS.has(i.reason ?? "")) ??
    items.find((i) => i.status === "NOT_COMPUTABLE");
  if (blocked) return { status: "NOT_COMPUTABLE", reason: blocked.reason };
  return { status: "NOT_FIRED", reason: null };
}

/**
 * The strongest score among the items that fired, so a project's indicator
 * reports its worst tender or contract. Undefined when nothing fired, which
 * the engine reads as "no middle band" and scores 1.
 */
function worstScore(items: { status: SignalStatus; score?: 0.5 | 1 }[]): 0.5 | 1 | undefined {
  const scores = items.filter((i) => i.status === "FIRED").map((i) => i.score ?? 1);
  if (scores.length === 0) return undefined;
  return scores.includes(1) ? 1 : 0.5;
}

/** numerator / denominator as a percentage, to two decimals, in exact integers. */
function percentOf(numerator: bigint, denominator: bigint): number {
  if (denominator === 0n) return 0;
  return Number((numerator * 10000n) / denominator) / 100;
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
  indicator: null,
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
  indicator: null,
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
  indicator: null,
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
  indicator: null,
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
  version: 4, // v4: the core index's minimums (Ү4), 14 / 20 / 5 working days
  category: "ATTENTION",
  indicator: { code: "A1.1", family: "A", weight: 2, critical: false, kind: "LEGAL", legalBasis: "ТБОНӨХБАҮХАтХ 32.3" },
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
  indicator: { code: "E1.2", family: "E", weight: 2, critical: false, kind: "RISK", legalBasis: "IMF WP/22/94" },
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
  indicator: { code: "A4.3", family: "A", weight: 2, critical: false, kind: "LEGAL", legalBasis: "Өгөгдлийн логик" },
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
 * winner-not-lowest-bid (ATTENTION), per tender, the core index's Ү7: the
 * bid list is COMPLETE, exactly one bid is marked winner, and a cheaper bid
 * lost. Scores 1 where a VALID bid is priced below the winner, 0.5 where the
 * only cheaper bids were ELIMINATED (the workbook's "хамгийн бага санал
 * хасагдаж, илүү үнэтэй нь шалгарсан"). Every VALID bid must have a price: a
 * missing price could be the lowest. An eliminated bid without a price is
 * left out, since it cannot show the winner was dearer.
 *
 * A tender with fewer than two priced bids has nothing to compare
 * (`single_bid`): the index marks the indicator not applicable.
 * The lowest price is not always the award criterion, and the wording says so.
 */
export const winnerNotLowestBid: Rule = {
  id: "winner-not-lowest-bid",
  version: 2, // v2: 0.5 for a cheaper eliminated bid; a single bid is not applicable
  category: "ATTENTION",
  indicator: { code: "C1.3", family: "C", weight: 2, critical: false, kind: "RISK", legalBasis: "Тендер үнэлэх аргачлал (Сангийн сайдын А/255)" },
  evaluate(facts) {
    if (facts.tenders.length === 0) return notComputable("no_tender", { tenders: [] }, []);
    const items = facts.tenders.map((t) => {
      const winners = t.bids.filter((b) => b.isWinner);
      const valid = t.bids.filter((b) => b.evaluationStatus === "VALID");
      const winner = winners.length === 1 ? winners[0]! : null;
      let status: SignalStatus;
      let reason: string | null = null;
      let lowest: (typeof valid)[number] | null = null;
      let cheaperEliminated: (typeof valid)[number] | null = null;
      let validCheaper = false;
      if (t.bidListStatus !== "COMPLETE") {
        status = "NOT_COMPUTABLE";
        reason = "bid_list_not_complete";
      } else if (t.bids.filter((b) => b.priceMnt !== null).length < 2) {
        status = "NOT_COMPUTABLE";
        reason = "single_bid";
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
        for (const b of t.bids) {
          if (b.evaluationStatus !== "ELIMINATED" || b.priceMnt === null || b.priceMnt >= winner.priceMnt) continue;
          if (cheaperEliminated === null || b.priceMnt < cheaperEliminated.priceMnt!) cheaperEliminated = b;
        }
        validCheaper = lowest !== null && lowest.priceMnt! < winner.priceMnt;
        status = validCheaper || cheaperEliminated !== null ? "FIRED" : "NOT_FIRED";
      }
      // How much more the winner costs than the cheapest bid that lost to it.
      const beaten = validCheaper ? lowest : cheaperEliminated;
      const premiumPercent =
        status === "FIRED" && beaten?.priceMnt && winner?.priceMnt
          ? percentOf(winner.priceMnt - beaten.priceMnt, beaten.priceMnt)
          : null;
      const score: 0.5 | 1 | undefined = status !== "FIRED" ? undefined : validCheaper ? 1 : 0.5;
      return {
        status,
        reason,
        score,
        inputs: {
          tenderId: t.id,
          bidListStatus: t.bidListStatus,
          validBidCount: valid.length,
          winnerName: winner?.supplierName ?? null,
          winnerPriceMnt: winner?.priceMnt?.toString() ?? null,
          lowestValidName: lowest?.supplierName ?? null,
          lowestValidPriceMnt: lowest?.priceMnt?.toString() ?? null,
          cheaperEliminatedName: cheaperEliminated?.supplierName ?? null,
          cheaperEliminatedPriceMnt: cheaperEliminated?.priceMnt?.toString() ?? null,
          premiumPercent,
          status,
          reason,
        },
      };
    });
    const { status, reason } = combine(items);
    return {
      status,
      reason,
      score: worstScore(items),
      inputs: { tenders: items.map((i) => i.inputs) },
      evidence: facts.tenders.map(tenderEvidence),
    };
  },
};


// ========================================================================
// Workbook indicators (rules 9-22)
//
// The team's indicator workbook ("Tenderly risk indicators") lists 55
// indicators; these are the ones the data we hold can decide today. Each
// carries its workbook code, weight and legal basis in `indicator`, and
// scores 1 for the workbook's "өндөр эрсдэл" condition or 0.5 for its
// "дунд" one. Every other indicator is listed on /ersdel as not yet
// computable, with what it would need.
// ========================================================================

/** Month of a date in Ulaanbaatar terms: the dates are stored as plain days. */
const monthOf = (d: Date): number => d.getUTCMonth() + 1;

// ------------------------------------------------------------------ A1.3

/**
 * long-bidding-window (ATTENTION), per tender: the window from publication
 * to opening is a large multiple of the median window for the same
 * procurement method across the whole dataset. A long window is not a
 * breach of anything; it is here because an unusually long one can mark a
 * tender held open for a particular bidder (IMF WP/22/94).
 *
 * Not computed where the method has fewer than minSameMethod tenders with
 * both dates: a median of two or three says nothing.
 */
export const longBiddingWindow: Rule = {
  id: "long-bidding-window",
  version: 1,
  category: "ATTENTION",
  indicator: { code: "A1.3", family: "A", weight: 1, critical: false, kind: "RISK", legalBasis: "IMF WP/22/94" },
  evaluate(facts, _asOfDate, corpus) {
    if (facts.tenders.length === 0) return notComputable("no_tender", { tenders: [] }, []);
    const { high, medium, minSameMethod } = SIGNAL_CONFIG.longBiddingWindow;
    const items = facts.tenders.map((t) => {
      const stats = t.method === null ? null : (corpus.biddingWindow.get(t.method) ?? null);
      let status: SignalStatus;
      let reason: string | null = null;
      let days: number | null = null;
      let ratio: number | null = null;
      if (t.method === null) {
        status = "NOT_COMPUTABLE";
        reason = "no_tender_method";
      } else if (t.publishedAt === null || t.openedAt === null) {
        status = "NOT_COMPUTABLE";
        reason = "no_tender_dates";
      } else if (t.openedAt.getTime() < t.publishedAt.getTime()) {
        status = "NOT_COMPUTABLE";
        reason = "tender_dates_inconsistent";
      } else if (stats === null || stats.count < minSameMethod || stats.median <= 0) {
        status = "NOT_COMPUTABLE";
        reason = "too_few_same_method";
      } else {
        days = workingDaysBetween(t.publishedAt, t.openedAt);
        ratio = Math.round((days / stats.median) * 100) / 100;
        status = ratio >= medium ? "FIRED" : "NOT_FIRED";
      }
      return {
        status,
        reason,
        score: (ratio !== null && ratio >= high ? 1 : 0.5) as 0.5 | 1,
        inputs: {
          tenderId: t.id,
          method: t.method,
          workingDays: days,
          methodMedianDays: stats?.median ?? null,
          methodTenderCount: stats?.count ?? null,
          ratio,
          status,
          reason,
        },
      };
    });
    const { status, reason } = combine(items);
    return {
      status,
      reason,
      score: worstScore(items),
      inputs: { tenders: items.map((i) => i.inputs) },
      evidence: facts.tenders.map(tenderEvidence),
    };
  },
};

// ------------------------------------------------------------------ A4.3

/**
 * funding-before-contract (ATTENTION), per project: a financing report is
 * dated before every recorded contract was signed. One half of the
 * workbook's A4.3 (the other, "contract before the award notice", needs a
 * notice date we do not hold); contract-before-tender-opening carries the
 * same code.
 *
 * Compared against the earliest contract, so a report that belongs to an
 * earlier contract of the same project never fires it.
 */
export const fundingBeforeContract: Rule = {
  id: "funding-before-contract",
  version: 1,
  category: "ATTENTION",
  indicator: { code: "A4.3", family: "A", weight: 2, critical: false, kind: "LEGAL", legalBasis: "Өгөгдлийн логик" },
  evaluate(facts) {
    const signed = facts.contracts.map((c) => c.signedAt).filter((d): d is Date => d !== null);
    const inputs = {
      contractCount: facts.contracts.length,
      reportCount: facts.progressReports.length,
      earliestSignedAt: null as string | null,
      earliestReportDate: null as string | null,
      reportsBefore: [] as Json[],
    };
    if (facts.contracts.length === 0) return notComputable("no_contract", inputs, []);
    if (signed.length === 0) return notComputable("no_signed_date", inputs, []);
    if (facts.progressReports.length === 0) return notComputable("no_progress_report", inputs, []);
    const earliest = new Date(Math.min(...signed.map((d) => d.getTime())));
    const before = facts.progressReports.filter((r) => r.reportDate.getTime() < earliest.getTime());
    const sortedReports = [...facts.progressReports].sort((a, b) => a.reportDate.getTime() - b.reportDate.getTime());
    inputs.earliestSignedAt = iso(earliest);
    inputs.earliestReportDate = iso(sortedReports[0]?.reportDate ?? null);
    inputs.reportsBefore = before.map((r) => ({ reportDate: iso(r.reportDate) }));
    if (before.length === 0) {
      return { status: "NOT_FIRED", reason: null, inputs, evidence: facts.contracts.map(contractEvidence) };
    }
    return {
      status: "FIRED",
      reason: null,
      inputs,
      evidence: [...before.map(reportEvidence), ...facts.contracts.map(contractEvidence)],
    };
  },
};

// ------------------------------------------------------------------ A5.1

/**
 * year-end-tender (ATTENTION), per tender: announced in December (score 1)
 * or November (0.5). Article 35.1.1 says a shortfall at the end of the year
 * is not a ground for urgency, so a cluster of year-end announcements is
 * worth a look. Announcing in December breaks no rule by itself.
 */
export const yearEndTender: Rule = {
  id: "year-end-tender",
  version: 1,
  category: "ATTENTION",
  indicator: { code: "A5.1", family: "A", weight: 1, critical: false, kind: "RISK", legalBasis: "ТБОНӨХБАҮХАтХ 35.1.1" },
  evaluate(facts) {
    if (facts.tenders.length === 0) return notComputable("no_tender", { tenders: [] }, []);
    const high: readonly number[] = SIGNAL_CONFIG.yearEndMonths.high;
    const medium: readonly number[] = SIGNAL_CONFIG.yearEndMonths.medium;
    const items = facts.tenders.map((t) => {
      const month = t.publishedAt === null ? null : monthOf(t.publishedAt);
      let status: SignalStatus;
      let reason: string | null = null;
      if (month === null) {
        status = "NOT_COMPUTABLE";
        reason = "no_published_date";
      } else {
        status = high.includes(month) || medium.includes(month) ? "FIRED" : "NOT_FIRED";
      }
      return {
        status,
        reason,
        score: (month !== null && high.includes(month) ? 1 : 0.5) as 0.5 | 1,
        inputs: { tenderId: t.id, publishedAt: iso(t.publishedAt), month, status, reason },
      };
    });
    const { status, reason } = combine(items);
    return {
      status,
      reason,
      score: worstScore(items),
      inputs: { tenders: items.map((i) => i.inputs) },
      evidence: facts.tenders.map(tenderEvidence),
    };
  },
};

// ------------------------------------------------------------------ B1.3

/**
 * non-open-method (ATTENTION), per tender: the procurement method is not an
 * open tender. Direct contracting and limited tendering score 1, the
 * comparison method 0.5. An open tender is the main method (32.1); the
 * others are lawful on their own grounds, which is why this is a prompt and
 * not a breach.
 *
 * Read from the method as the source writes it, so a method we do not
 * recognise is NOT_FIRED rather than a guess.
 */
export const nonOpenMethod: Rule = {
  id: "non-open-method",
  version: 1,
  category: "ATTENTION",
  indicator: { code: "B1.3", family: "B", weight: 3, critical: false, kind: "RISK", legalBasis: "ТБОНӨХБАҮХАтХ 32.1, 35.1; IMF WP/22/94" },
  evaluate(facts) {
    if (facts.tenders.length === 0) return notComputable("no_tender", { tenders: [] }, []);
    const { high, medium } = SIGNAL_CONFIG.closedMethods;
    const items = facts.tenders.map((t) => {
      const method = t.method?.toLowerCase() ?? null;
      let status: SignalStatus;
      let reason: string | null = null;
      let band: "high" | "medium" | null = null;
      if (method === null) {
        status = "NOT_COMPUTABLE";
        reason = "no_tender_method";
      } else {
        if (high.some((word) => method.includes(word))) band = "high";
        else if (medium.some((word) => method.includes(word))) band = "medium";
        status = band === null ? "NOT_FIRED" : "FIRED";
      }
      return {
        status,
        reason,
        score: (band === "high" ? 1 : 0.5) as 0.5 | 1,
        inputs: { tenderId: t.id, method: t.method, band, status, reason },
      };
    });
    const { status, reason } = combine(items);
    return {
      status,
      reason,
      score: worstScore(items),
      inputs: { tenders: items.map((i) => i.inputs) },
      evidence: facts.tenders.map(tenderEvidence),
    };
  },
};

// ------------------------------------------------------------------ C1.1

/**
 * single-bidder (ATTENTION), per tender: one bidder took part (score 1) or
 * two (0.5). The strongest of the international indicators (Fazekas &
 * Kocsis; IMF WP/22/94). One bid is lawful (30.2.1); it is a prompt.
 *
 * The count is the number reported by the source where there is one, else
 * the recorded bids but only when the list is marked COMPLETE: a partial
 * list of one bid is not a tender with one bidder.
 */
export const singleBidder: Rule = {
  id: "single-bidder",
  version: 1,
  category: "ATTENTION",
  indicator: { code: "C1.1", family: "C", weight: 3, critical: false, kind: "RISK", legalBasis: "ТБОНӨХБАҮХАтХ 30.2.1; IMF WP/22/94" },
  evaluate(facts) {
    if (facts.tenders.length === 0) return notComputable("no_tender", { tenders: [] }, []);
    const { high, medium } = SIGNAL_CONFIG.bidderCount;
    const items = facts.tenders.map((t) => {
      const count =
        t.reportedBidderCount !== null ? t.reportedBidderCount : t.bidListStatus === "COMPLETE" ? t.bids.length : null;
      let status: SignalStatus;
      let reason: string | null = null;
      if (count === null) {
        status = "NOT_COMPUTABLE";
        reason = "bidder_count_unknown";
      } else if (count === 0) {
        // A document saying no bids arrived is a different fact; C1.2 covers it.
        status = "NOT_FIRED";
      } else {
        status = count <= medium ? "FIRED" : "NOT_FIRED";
      }
      return {
        status,
        reason,
        score: (count !== null && count <= high ? 1 : 0.5) as 0.5 | 1,
        inputs: {
          tenderId: t.id,
          bidderCount: count,
          countedFrom: t.reportedBidderCount !== null ? "reported" : "bids",
          bidListStatus: t.bidListStatus,
          status,
          reason,
        },
      };
    });
    const { status, reason } = combine(items);
    return {
      status,
      reason,
      score: worstScore(items),
      inputs: { tenders: items.map((i) => i.inputs) },
      evidence: facts.tenders.map(tenderEvidence),
    };
  },
};

// ------------------------------------------------------------------ C1.4

/**
 * most-bidders-eliminated (ATTENTION), per tender: of at least minBidders
 * recorded bids, the share marked ELIMINATED is at or above the threshold.
 * Only a COMPLETE bid list is counted, and a bid whose evaluation is UNKNOWN
 * is neither eliminated nor valid, so a list with any UNKNOWN cannot be
 * computed: its share would be a guess.
 */
export const mostBiddersEliminated: Rule = {
  id: "most-bidders-eliminated",
  version: 1,
  category: "ATTENTION",
  indicator: { code: "C1.4", family: "C", weight: 2, critical: false, kind: "RISK", legalBasis: "Тендер үнэлэх аргачлал (Сангийн сайдын А/255)" },
  evaluate(facts) {
    if (facts.tenders.length === 0) return notComputable("no_tender", { tenders: [] }, []);
    const { high, medium, minBidders } = SIGNAL_CONFIG.eliminatedSharePercent;
    const items = facts.tenders.map((t) => {
      const eliminated = t.bids.filter((b) => b.evaluationStatus === "ELIMINATED").length;
      const share = t.bids.length === 0 ? null : Math.round((eliminated / t.bids.length) * 10000) / 100;
      let status: SignalStatus;
      let reason: string | null = null;
      if (t.bidListStatus !== "COMPLETE") {
        status = "NOT_COMPUTABLE";
        reason = "bid_list_not_complete";
      } else if (t.bids.length < minBidders) {
        status = "NOT_COMPUTABLE";
        reason = "too_few_bids";
      } else if (t.bids.some((b) => b.evaluationStatus === "UNKNOWN")) {
        status = "NOT_COMPUTABLE";
        reason = "evaluation_unknown";
      } else {
        status = share !== null && share >= medium ? "FIRED" : "NOT_FIRED";
      }
      return {
        status,
        reason,
        score: (share !== null && share >= high ? 1 : 0.5) as 0.5 | 1,
        inputs: {
          tenderId: t.id,
          bidCount: t.bids.length,
          eliminatedCount: eliminated,
          eliminatedPercent: share,
          status,
          reason,
        },
      };
    });
    const { status, reason } = combine(items);
    return {
      status,
      reason,
      score: worstScore(items),
      inputs: { tenders: items.map((i) => i.inputs) },
      evidence: facts.tenders.map(tenderEvidence),
    };
  },
};

// ------------------------------------------------------------------ D2.2

/**
 * bid-prices-clustered (ATTENTION), per tender: at least minBids bids all
 * carry a price and those prices sit very close together (coefficient of
 * variation below the threshold). Prices that barely differ are one of the
 * patterns a price agreement leaves behind (7.1.4, 48.8); they can equally
 * come from a well-specified lot, which is why it is a prompt.
 */
export const bidPricesClustered: Rule = {
  id: "bid-prices-clustered",
  version: 2, // v2: the core index's thresholds (Ү8): under 1% / 1-2%, from two priced bids
  category: "ATTENTION",
  indicator: { code: "D2.2", family: "D", weight: 2, critical: false, kind: "RISK", legalBasis: "ТБОНӨХБАҮХАтХ 7.1.4, 48.8" },
  evaluate(facts) {
    if (facts.tenders.length === 0) return notComputable("no_tender", { tenders: [] }, []);
    const { high, medium, minBids } = SIGNAL_CONFIG.bidSpreadPercent;
    const items = facts.tenders.map((t) => {
      const priced = t.bids.filter((b) => b.priceMnt !== null).map((b) => Number(b.priceMnt));
      let status: SignalStatus;
      let reason: string | null = null;
      let spread: number | null = null;
      if (t.bids.length < minBids) {
        status = "NOT_COMPUTABLE";
        // A complete list of one bid has no spread to measure; a partial one is unknown.
        reason = t.bidListStatus === "COMPLETE" ? "single_bid" : "too_few_bids";
      } else if (priced.length !== t.bids.length) {
        status = "NOT_COMPUTABLE";
        reason = "bid_price_missing";
      } else {
        const mean = priced.reduce((a, b) => a + b, 0) / priced.length;
        if (mean <= 0) {
          status = "NOT_COMPUTABLE";
          reason = "bid_price_missing";
        } else {
          const variance = priced.reduce((a, b) => a + (b - mean) ** 2, 0) / priced.length;
          spread = Math.round((Math.sqrt(variance) / mean) * 10000) / 100;
          status = spread < medium ? "FIRED" : "NOT_FIRED";
        }
      }
      return {
        status,
        reason,
        score: (spread !== null && spread < high ? 1 : 0.5) as 0.5 | 1,
        inputs: { tenderId: t.id, bidCount: t.bids.length, spreadPercent: spread, status, reason },
      };
    });
    const { status, reason } = combine(items);
    return {
      status,
      reason,
      score: worstScore(items),
      inputs: { tenders: items.map((i) => i.inputs) },
      evidence: facts.tenders.map(tenderEvidence),
    };
  },
};

// ------------------------------------------------------------------ E1.1

/**
 * contract-near-tender-budget (ATTENTION), per contract, the core index's
 * Ү6: the contract is priced at or just under the tender's budget. A
 * contract above the budget is Ү13 (contract-above-tender-budget), not
 * this, so one fact never scores twice.
 *
 * Where the project has no contract yet, the winning bid's price stands in
 * for it, as the workbook says ("гэрээгүй бол шалгарсан саналын үнэ"). The
 * budget is always the tender's own, never the budget line's.
 */
export const contractNearTenderBudget: Rule = {
  id: "contract-near-tender-budget",
  version: 2, // v2: the winning bid stands in where there is no contract
  category: "ATTENTION",
  indicator: { code: "E1.1", family: "E", weight: 2, critical: false, kind: "RISK", legalBasis: "IMF WP/22/94" },
  evaluate(facts) {
    const { high, medium } = SIGNAL_CONFIG.contractToBudgetPercent;
    type Priced = {
      basis: "contract" | "winning_bid";
      tenderId: string | null;
      supplierName: string;
      amountMnt: bigint;
      budget: bigint | null;
      reason: string | null;
    };
    const links = linkContracts(facts);
    let priced: Priced[] = links.map(({ contract: c, tender, reason }) => ({
      basis: "contract",
      tenderId: c.tenderId,
      supplierName: c.supplierName,
      amountMnt: c.amountMnt,
      budget: tender?.budgetAmountMnt ?? null,
      reason,
    }));
    let evidence = linkedEvidence(links);
    if (facts.contracts.length === 0) {
      const awarded = facts.tenders.flatMap((t) => {
        const winners = t.bids.filter((b) => b.isWinner);
        const winner = winners.length === 1 ? winners[0]! : null;
        return t.status === "CANCELLED" || winner === null || winner.priceMnt === null ? [] : [{ tender: t, winner }];
      });
      if (awarded.length === 0) return notComputable("no_contract", { contracts: [] }, []);
      priced = awarded.map(({ tender, winner }) => ({
        basis: "winning_bid",
        tenderId: tender.id,
        supplierName: winner.supplierName,
        amountMnt: winner.priceMnt!,
        budget: tender.budgetAmountMnt,
        reason: null,
      }));
      evidence = awarded.map(({ tender }) => tenderEvidence(tender));
    }
    const items = priced.map((c) => {
      let status: SignalStatus;
      let reason = c.reason;
      let percent: number | null = null;
      if (reason !== null) status = "NOT_COMPUTABLE";
      else if (c.budget === null || c.budget <= 0n) {
        status = "NOT_COMPUTABLE";
        reason = "no_tender_budget";
      } else {
        percent = percentOf(c.amountMnt, c.budget);
        status = percent >= medium && percent <= 100 ? "FIRED" : "NOT_FIRED";
      }
      return {
        status,
        reason,
        score: (percent !== null && percent >= high ? 1 : 0.5) as 0.5 | 1,
        inputs: {
          tenderId: c.tenderId,
          supplierName: c.supplierName,
          basis: c.basis,
          contractAmountMnt: c.amountMnt.toString(),
          tenderBudgetMnt: c.budget?.toString() ?? null,
          percentOfBudget: percent,
          status,
          reason,
        },
      };
    });
    const { status, reason } = combine(items);
    return { status, reason, score: worstScore(items), inputs: { contracts: items.map((i) => i.inputs) }, evidence };
  },
};

// ------------------------------------------------------- D3.2 and D3.6

/** The supplier's contracts here that were signed before this one. */
function earlierContracts(corpus: Corpus, contract: ContractFact): CorpusContract[] {
  if (contract.signedAt === null) return [];
  const all = corpus.contractsBySupplier.get(contract.supplierKey) ?? [];
  return all.filter((c) => c.signedAt !== null && c.signedAt.getTime() < contract.signedAt!.getTime());
}

/**
 * contract-far-above-supplier-history (ATTENTION), per contract: the
 * contract is several times larger than the largest the same supplier had
 * won here before. "Before" and "here" both matter: the comparison is only
 * against the contracts this site holds, and the card says so.
 */
export const contractFarAboveSupplierHistory: Rule = {
  id: "contract-far-above-supplier-history",
  version: 1,
  category: "ATTENTION",
  indicator: { code: "D3.2", family: "D", weight: 1, critical: false, kind: "RISK", legalBasis: "Статистик" },
  evaluate(facts, _asOfDate, corpus) {
    if (facts.contracts.length === 0) return notComputable("no_contract", { contracts: [] }, []);
    const { high, medium } = SIGNAL_CONFIG.contractJump;
    const items = facts.contracts.map((c) => {
      const earlier = earlierContracts(corpus, c);
      let status: SignalStatus;
      let reason: string | null = null;
      let ratio: number | null = null;
      let largest: bigint | null = null;
      if (c.signedAt === null) {
        status = "NOT_COMPUTABLE";
        reason = "no_signed_date";
      } else if (earlier.length === 0) {
        status = "NOT_COMPUTABLE";
        reason = "no_earlier_contract";
      } else {
        largest = earlier.reduce((max, e) => (e.amountMnt > max ? e.amountMnt : max), 0n);
        if (largest <= 0n) {
          status = "NOT_COMPUTABLE";
          reason = "no_contract_amount";
        } else {
          ratio = Math.round(Number((c.amountMnt * 100n) / largest)) / 100;
          status = ratio >= medium ? "FIRED" : "NOT_FIRED";
        }
      }
      return {
        status,
        reason,
        score: (ratio !== null && ratio >= high ? 1 : 0.5) as 0.5 | 1,
        inputs: {
          supplierName: c.supplierName,
          contractAmountMnt: c.amountMnt.toString(),
          earlierContractCount: earlier.length,
          largestEarlierMnt: largest?.toString() ?? null,
          ratio,
          status,
          reason,
        },
      };
    });
    const { status, reason } = combine(items);
    return {
      status,
      reason,
      score: worstScore(items),
      inputs: { contracts: items.map((i) => i.inputs) },
      evidence: facts.contracts.map(contractEvidence),
    };
  },
};

/**
 * supplier-earlier-contract-unfinished (ATTENTION), per contract: when this
 * contract was signed, an earlier contract of the same supplier here had
 * passed its end date (its extended one where there is one) with no
 * handover document.
 *
 * Only the workbook's middle condition is implemented, so it never scores
 * more than 0.5: the stronger one reads on a cancelled contract or an audit
 * finding, and neither is in our data. The card never says the earlier work
 * was late, only that no handover was recorded.
 */
export const supplierEarlierContractUnfinished: Rule = {
  id: "supplier-earlier-contract-unfinished",
  version: 1,
  category: "ATTENTION",
  indicator: { code: "D3.6", family: "D", weight: 2, critical: false, kind: "RISK", legalBasis: "Статистик; ҮАГ-ын аудитын тайлан" },
  evaluate(facts, _asOfDate, corpus) {
    if (facts.contracts.length === 0) return notComputable("no_contract", { contracts: [] }, []);
    const items = facts.contracts.map((c) => {
      const earlier = earlierContracts(corpus, c);
      let status: SignalStatus;
      let reason: string | null = null;
      let unfinished: CorpusContract[] = [];
      if (c.signedAt === null) {
        status = "NOT_COMPUTABLE";
        reason = "no_signed_date";
      } else if (earlier.length === 0) {
        status = "NOT_COMPUTABLE";
        reason = "no_earlier_contract";
      } else if (earlier.every((e) => (e.extendedEndDate ?? e.endDate) === null)) {
        status = "NOT_COMPUTABLE";
        reason = "no_end_date";
      } else {
        unfinished = earlier.filter((e) => {
          const end = e.extendedEndDate ?? e.endDate;
          return end !== null && e.handedOverAt === null && end.getTime() < c.signedAt!.getTime();
        });
        status = unfinished.length > 0 ? "FIRED" : "NOT_FIRED";
      }
      return {
        status,
        reason,
        score: 0.5 as const,
        inputs: {
          supplierName: c.supplierName,
          signedAt: iso(c.signedAt),
          earlierContractCount: earlier.length,
          unfinishedEarlier: unfinished.map((e) => ({
            projectId: e.projectId,
            endDate: iso(e.extendedEndDate ?? e.endDate),
          })),
          status,
          reason,
        },
      };
    });
    const { status, reason } = combine(items);
    return {
      status,
      reason,
      score: worstScore(items),
      inputs: { contracts: items.map((i) => i.inputs) },
      evidence: facts.contracts.map(contractEvidence),
    };
  },
};

// -------------------------------------------------- G1.2, G1.3, G1.6, G1.9

/**
 * contract-without-tender (DATA_GAP): the project has a contract but no
 * tender, and the team looked for one and did not find it. A tender
 * invitation has to be published (18.1), so a contract with no findable
 * invitation is a gap worth reporting.
 *
 * NOT_COMPUTABLE while nobody has searched: "not looked for" is not
 * "not found".
 */
export const contractWithoutTender: Rule = {
  id: "contract-without-tender",
  version: 1,
  category: "DATA_GAP",
  indicator: { code: "G1.2", family: "G", weight: 3, critical: false, kind: "LEGAL", legalBasis: "ТБОНӨХБАҮХАтХ 18.1" },
  evaluate(facts) {
    const inputs = {
      contractCount: facts.contracts.length,
      tenderCount: facts.tenders.length,
      tenderSearchStatus: facts.search.tender,
    };
    if (facts.contracts.length === 0) return notComputable("no_contract", inputs, []);
    if (facts.tenders.length > 0) {
      return { status: "NOT_FIRED", reason: null, inputs, evidence: facts.tenders.map(tenderEvidence) };
    }
    if (facts.search.tender !== "SEARCHED_NOT_FOUND") return notComputable("tender_not_searched", inputs, []);
    return { status: "FIRED", reason: null, inputs, evidence: facts.contracts.map(contractEvidence) };
  },
};

/**
 * tender-opening-not-published (DATA_GAP), per tender: no bid is recorded
 * and the bid list is marked UNKNOWN, so no record of the opening was
 * found. The opening result has to be published (23.2).
 */
export const tenderOpeningNotPublished: Rule = {
  id: "tender-opening-not-published",
  version: 1,
  category: "DATA_GAP",
  indicator: { code: "G1.3", family: "G", weight: 1, critical: false, kind: "LEGAL", legalBasis: "ТБОНӨХБАҮХАтХ 23.2" },
  evaluate(facts) {
    if (facts.tenders.length === 0) return notComputable("no_tender", { tenders: [] }, []);
    const items = facts.tenders.map((t) => {
      const status: SignalStatus = t.bidListStatus === "UNKNOWN" && t.bids.length === 0 ? "FIRED" : "NOT_FIRED";
      return {
        status,
        reason: null,
        inputs: { tenderId: t.id, bidListStatus: t.bidListStatus, bidCount: t.bids.length, status },
      };
    });
    const { status, reason } = combine(items);
    return { status, reason, inputs: { tenders: items.map((i) => i.inputs) }, evidence: facts.tenders.map(tenderEvidence) };
  },
};

/**
 * funding-without-contract (DATA_GAP): financing was reported but no
 * contract was found, and the team looked. A contract has to be published
 * (39.4).
 */
export const fundingWithoutContract: Rule = {
  id: "funding-without-contract",
  version: 1,
  category: "DATA_GAP",
  indicator: { code: "G1.6", family: "G", weight: 3, critical: false, kind: "LEGAL", legalBasis: "ТБОНӨХБАҮХАтХ 39.4" },
  evaluate(facts) {
    const inputs = {
      reportCount: facts.progressReports.length,
      contractCount: facts.contracts.length,
      contractSearchStatus: facts.search.contract,
    };
    if (facts.progressReports.length === 0) return notComputable("no_progress_report", inputs, []);
    if (facts.contracts.length > 0) {
      return { status: "NOT_FIRED", reason: null, inputs, evidence: facts.contracts.map(contractEvidence) };
    }
    if (facts.search.contract !== "SEARCHED_NOT_FOUND") return notComputable("contract_not_searched", inputs, []);
    return { status: "FIRED", reason: null, inputs, evidence: facts.progressReports.map(reportEvidence) };
  },
};

/**
 * budget-without-tender (DATA_GAP), half of the core index's Ү1: the project
 * has a budget, and its tender was looked for and not found. Scores 1 where
 * money has already moved (a contract was signed or financing reported) or
 * the budget decision is tenderDelayMonths.high months old; 0.5 from
 * tenderDelayMonths.medium months. A tender nobody looked for decides
 * nothing.
 */
export const budgetWithoutTender: Rule = {
  id: "budget-without-tender",
  version: 2, // v2: the core index's bands (Ү1): 6 months scores 1, 3 to 6 scores 0.5
  category: "DATA_GAP",
  indicator: { code: "G1.9", family: "G", weight: 3, critical: false, kind: "LEGAL", legalBasis: "ТБОНӨХБАҮХАтХ 18.1, 44.3" },
  evaluate(facts, asOfDate) {
    const decided = facts.budgetLines.map((b) => b.decidedAt);
    const earliest = decided.length === 0 ? null : new Date(Math.min(...decided.map((d) => d.getTime())));
    const monthsSince =
      earliest === null ? null : Math.floor((asOfDate.getTime() - earliest.getTime()) / (30 * DAY_MS));
    const moneyMoved = facts.contracts.length > 0 || facts.progressReports.length > 0;
    const inputs = {
      budgetLineCount: facts.budgetLines.length,
      tenderCount: facts.tenders.length,
      earliestDecidedAt: iso(earliest),
      monthsSinceDecision: monthsSince,
      hasContractOrFunding: moneyMoved,
      tenderSearchStatus: facts.search.tender,
    };
    if (facts.budgetLines.length === 0) return notComputable("no_budget_line", inputs, []);
    if (facts.tenders.length > 0) {
      return { status: "NOT_FIRED", reason: null, inputs, evidence: facts.tenders.map(tenderEvidence) };
    }
    if (facts.search.tender !== "SEARCHED_NOT_FOUND") return notComputable("tender_not_searched", inputs, []);
    if (moneyMoved) {
      return {
        status: "FIRED",
        reason: null,
        score: 1,
        inputs,
        evidence: [...facts.contracts.map(contractEvidence), ...facts.progressReports.map(reportEvidence)],
      };
    }
    const { high, medium } = SIGNAL_CONFIG.tenderDelayMonths;
    if (monthsSince !== null && monthsSince >= medium) {
      const score = monthsSince >= high ? 1 : 0.5;
      return { status: "FIRED", reason: null, score, inputs, evidence: facts.budgetLines.map(budgetEvidence) };
    }
    return { status: "NOT_FIRED", reason: null, inputs, evidence: facts.budgetLines.map(budgetEvidence) };
  },
};


// ========================================================================
// Indicators the new sheet columns unlock (rules 23-29)
//
// awarded_at, award_notice_published_at and category on Tenders;
// paid_amount and year_budget_amount on Progress. Every one of these
// columns may be missing from the sheet, in which case it reads as blank
// and these rules return NOT_COMPUTABLE — never a guess.
// ========================================================================

/** The tender a contract names, within this project. */
function tenderOf(facts: ProjectFacts, contract: ContractFact): TenderFact | null {
  if (contract.tenderId === null) return null;
  return facts.tenders.find((t) => t.id === contract.tenderId) ?? null;
}

/**
 * The contracts and the tenders they name, without duplicates. A rule that
 * reads a tender's fields through a contract rests on both rows, so both
 * belong in its evidence: otherwise an UNVERIFIED tender could change the
 * result with nothing for the page to link.
 */
function contractAndTenderEvidence(facts: ProjectFacts): Evidence[] {
  const tenders = new Map<string, TenderFact>();
  for (const c of facts.contracts) {
    const t = tenderOf(facts, c);
    if (t !== null) tenders.set(t.id, t);
  }
  return [...facts.contracts.map(contractEvidence), ...[...tenders.values()].map(tenderEvidence)];
}

// ------------------------------------------------------------------ A3.3

/**
 * long-evaluation (ATTENTION), per tender: more working days from the
 * opening to the award than the law allows even with an extension (24.3).
 * The shorter limit of 24.1 is a separate indicator (A3.2) and needs the
 * extension records we do not hold, so only this one is computed.
 */
export const longEvaluation: Rule = {
  id: "long-evaluation",
  version: 1,
  category: "ATTENTION",
  indicator: { code: "A3.3", family: "A", weight: 2, critical: false, kind: "LEGAL", legalBasis: "ТБОНӨХБАҮХАтХ 24.3" },
  evaluate(facts) {
    if (facts.tenders.length === 0) return notComputable("no_tender", { tenders: [] }, []);
    const limit = SIGNAL_CONFIG.maxEvaluationWorkingDays;
    const items = facts.tenders.map((t) => {
      let status: SignalStatus;
      let reason: string | null = null;
      let days: number | null = null;
      if (t.openedAt === null || t.awardedAt === null) {
        status = "NOT_COMPUTABLE";
        reason = "no_award_date";
      } else if (t.awardedAt.getTime() < t.openedAt.getTime()) {
        status = "NOT_COMPUTABLE";
        reason = "award_dates_inconsistent";
      } else {
        days = workingDaysBetween(t.openedAt, t.awardedAt);
        status = days > limit ? "FIRED" : "NOT_FIRED";
      }
      return {
        status,
        reason,
        inputs: { tenderId: t.id, openedAt: iso(t.openedAt), awardedAt: iso(t.awardedAt), workingDays: days, limit, status, reason },
      };
    });
    const { status, reason } = combine(items);
    return { status, reason, inputs: { tenders: items.map((i) => i.inputs) }, evidence: facts.tenders.map(tenderEvidence) };
  },
};

// ------------------------------------------------------------------ A3.4

/**
 * short-evaluation (ATTENTION), per tender: at least minBidders took part
 * and the winner was chosen within a working day or two of the opening.
 * Judging several bids that fast is worth a look, not a breach.
 */
export const shortEvaluation: Rule = {
  id: "short-evaluation",
  version: 1,
  category: "ATTENTION",
  indicator: { code: "A3.4", family: "A", weight: 1, critical: false, kind: "RISK", legalBasis: "IMF WP/22/94" },
  evaluate(facts) {
    if (facts.tenders.length === 0) return notComputable("no_tender", { tenders: [] }, []);
    const { high, medium, minBidders } = SIGNAL_CONFIG.shortEvaluation;
    const items = facts.tenders.map((t) => {
      const bidders = t.reportedBidderCount ?? (t.bidListStatus === "COMPLETE" ? t.bids.length : null);
      let status: SignalStatus;
      let reason: string | null = null;
      let days: number | null = null;
      if (t.openedAt === null || t.awardedAt === null) {
        status = "NOT_COMPUTABLE";
        reason = "no_award_date";
      } else if (t.awardedAt.getTime() < t.openedAt.getTime()) {
        status = "NOT_COMPUTABLE";
        reason = "award_dates_inconsistent";
      } else if (bidders === null) {
        status = "NOT_COMPUTABLE";
        reason = "bidder_count_unknown";
      } else if (bidders < minBidders) {
        // Judging one or two bids quickly says nothing.
        status = "NOT_FIRED";
      } else {
        days = workingDaysBetween(t.openedAt, t.awardedAt);
        status = days <= medium ? "FIRED" : "NOT_FIRED";
      }
      return {
        status,
        reason,
        score: (days !== null && days <= high ? 1 : 0.5) as 0.5 | 1,
        inputs: { tenderId: t.id, bidderCount: bidders, workingDays: days, status, reason },
      };
    });
    const { status, reason } = combine(items);
    return {
      status,
      reason,
      score: worstScore(items),
      inputs: { tenders: items.map((i) => i.inputs) },
      evidence: facts.tenders.map(tenderEvidence),
    };
  },
};

// ------------------------------------------------------------------ A4.1

/**
 * contract-soon-after-notice (ATTENTION), per contract: signed before the
 * standstill of 30.1 had run from the award notice. The law excepts a
 * single-bidder tender and a directly awarded contract, so neither fires
 * here.
 */
export const contractSoonAfterNotice: Rule = {
  id: "contract-soon-after-notice",
  version: 1,
  category: "ATTENTION",
  indicator: { code: "A4.1", family: "A", weight: 2, critical: false, kind: "LEGAL", legalBasis: "ТБОНӨХБАҮХАтХ 30.1, 30.2" },
  evaluate(facts) {
    if (facts.contracts.length === 0) return notComputable("no_contract", { contracts: [] }, []);
    const minDays = SIGNAL_CONFIG.minDaysNoticeToContract;
    const items = facts.contracts.map((c) => {
      const tender = tenderOf(facts, c);
      const notice = tender?.awardNoticePublishedAt ?? null;
      const bidders = tender === null ? null : (tender.reportedBidderCount ?? (tender.bidListStatus === "COMPLETE" ? tender.bids.length : null));
      const direct = (tender?.method ?? "").toLowerCase().includes("шууд гэрээ");
      let status: SignalStatus;
      let reason: string | null = null;
      let days: number | null = null;
      if (tender === null) {
        status = "NOT_COMPUTABLE";
        reason = "no_tender_link";
      } else if (notice === null || c.signedAt === null) {
        status = "NOT_COMPUTABLE";
        reason = "no_notice_date";
      } else if (c.signedAt.getTime() < notice.getTime()) {
        status = "NOT_COMPUTABLE";
        reason = "notice_after_contract";
      } else if (direct || bidders === 1) {
        // The standstill does not apply to these (30.2).
        status = "NOT_FIRED";
      } else {
        days = workingDaysBetween(notice, c.signedAt);
        status = days < minDays ? "FIRED" : "NOT_FIRED";
      }
      return {
        status,
        reason,
        inputs: {
          tenderId: c.tenderId,
          supplierName: c.supplierName,
          noticePublishedAt: iso(notice),
          signedAt: iso(c.signedAt),
          workingDays: days,
          minDays,
          exempt: direct || bidders === 1,
          status,
          reason,
        },
      };
    });
    const { status, reason } = combine(items);
    return { status, reason, inputs: { contracts: items.map((i) => i.inputs) }, evidence: contractAndTenderEvidence(facts) };
  },
};

// ------------------------------------------------------------------ G1.5

/**
 * award-notice-late (DATA_GAP), per tender: the award notice was published
 * more working days after the award than 29.2 allows.
 *
 * Only the workbook's middle condition, so it never scores more than 0.5:
 * the stronger one is "never published", and a blank date here means we do
 * not know, not that nothing was published.
 */
export const awardNoticeLate: Rule = {
  id: "award-notice-late",
  version: 1,
  category: "DATA_GAP",
  indicator: { code: "G1.5", family: "G", weight: 1, critical: false, kind: "LEGAL", legalBasis: "ТБОНӨХБАҮХАтХ 29.2" },
  evaluate(facts) {
    if (facts.tenders.length === 0) return notComputable("no_tender", { tenders: [] }, []);
    const limit = SIGNAL_CONFIG.maxDaysAwardToNotice;
    const items = facts.tenders.map((t) => {
      let status: SignalStatus;
      let reason: string | null = null;
      let days: number | null = null;
      if (t.awardedAt === null || t.awardNoticePublishedAt === null) {
        status = "NOT_COMPUTABLE";
        reason = "no_notice_date";
      } else if (t.awardNoticePublishedAt.getTime() < t.awardedAt.getTime()) {
        status = "NOT_COMPUTABLE";
        reason = "notice_before_award";
      } else {
        days = workingDaysBetween(t.awardedAt, t.awardNoticePublishedAt);
        status = days > limit ? "FIRED" : "NOT_FIRED";
      }
      return {
        status,
        reason,
        score: 0.5 as const,
        inputs: {
          tenderId: t.id,
          awardedAt: iso(t.awardedAt),
          noticePublishedAt: iso(t.awardNoticePublishedAt),
          workingDays: days,
          limit,
          status,
          reason,
        },
      };
    });
    const { status, reason } = combine(items);
    return {
      status,
      reason,
      score: worstScore(items),
      inputs: { tenders: items.map((i) => i.inputs) },
      evidence: facts.tenders.map(tenderEvidence),
    };
  },
};

// ------------------------------------------------------------ D3.3, D3.4

/** Every contract of this project's category and year, across the dataset. */
function categoryGroup(corpus: Corpus, category: string | null, fiscalYear: number): CorpusContract[] {
  if (category === null) return [];
  return corpus.contractsByCategoryYear.get(categoryYearKey(category, fiscalYear)) ?? [];
}

/**
 * supplier-category-share (ATTENTION), per contract: of everything spent on
 * this kind of work in this year, this supplier holds a large share. The
 * share is of the contracts recorded here, not of everything the district
 * signed, and the card says so.
 */
export const supplierCategoryShare: Rule = {
  id: "supplier-category-share",
  version: 2, // v2: not computed below categoryMinContracts contracts in the category (Ү10)
  category: "ATTENTION",
  indicator: { code: "D3.3", family: "D", weight: 2, critical: false, kind: "RISK", legalBasis: "IMF WP/22/94" },
  evaluate(facts, _asOfDate, corpus) {
    if (facts.contracts.length === 0) return notComputable("no_contract", { contracts: [] }, []);
    const { high, medium } = SIGNAL_CONFIG.categorySharePercent;
    const minContracts = SIGNAL_CONFIG.categoryMinContracts;
    const items = facts.contracts.map((c) => {
      const category = tenderOf(facts, c)?.category ?? null;
      const group = categoryGroup(corpus, category, facts.fiscalYear);
      let status: SignalStatus;
      let reason: string | null = null;
      let share: number | null = null;
      let total = 0n;
      let mine = 0n;
      if (category === null) {
        status = "NOT_COMPUTABLE";
        reason = "no_category";
      } else if (group.length < minContracts) {
        status = "NOT_COMPUTABLE";
        reason = "too_few_in_category";
      } else {
        for (const row of group) {
          total += row.amountMnt;
          if (row.supplierKey === c.supplierKey) mine += row.amountMnt;
        }
        if (total <= 0n) {
          status = "NOT_COMPUTABLE";
          reason = "no_contract_amount";
        } else {
          share = percentOf(mine, total);
          status = share >= medium ? "FIRED" : "NOT_FIRED";
        }
      }
      return {
        status,
        reason,
        score: (share !== null && share >= high ? 1 : 0.5) as 0.5 | 1,
        inputs: {
          supplierName: c.supplierName,
          category,
          fiscalYear: facts.fiscalYear,
          categoryContractCount: group.length,
          supplierAmountMnt: mine.toString(),
          categoryTotalMnt: total.toString(),
          sharePercent: share,
          status,
          reason,
        },
      };
    });
    const { status, reason } = combine(items);
    return {
      status,
      reason,
      score: worstScore(items),
      inputs: { contracts: items.map((i) => i.inputs) },
      evidence: contractAndTenderEvidence(facts),
    };
  },
};

/**
 * supplier-repeat-in-category (ATTENTION), per contract: the same buyer gave
 * this supplier several contracts for the same kind of work in one year.
 */
export const supplierRepeatInCategory: Rule = {
  id: "supplier-repeat-in-category",
  version: 2, // v2: not computed below categoryMinContracts contracts in the category (Ү10)
  category: "ATTENTION",
  indicator: { code: "D3.4", family: "D", weight: 2, critical: false, kind: "RISK", legalBasis: "Статистик (давтан шалгаралт)" },
  evaluate(facts, _asOfDate, corpus) {
    if (facts.contracts.length === 0) return notComputable("no_contract", { contracts: [] }, []);
    const { high, medium } = SIGNAL_CONFIG.repeatInCategory;
    const items = facts.contracts.map((c) => {
      const tender = tenderOf(facts, c);
      const category = tender?.category ?? null;
      const buyer = tender?.procuringEntity ?? null;
      let status: SignalStatus;
      let reason: string | null = null;
      let count: number | null = null;
      if (category === null || buyer === null) {
        status = "NOT_COMPUTABLE";
        reason = "no_category";
      } else if (categoryGroup(corpus, category, facts.fiscalYear).length < SIGNAL_CONFIG.categoryMinContracts) {
        status = "NOT_COMPUTABLE";
        reason = "too_few_in_category";
      } else {
        count = categoryGroup(corpus, category, facts.fiscalYear).filter(
          (row) => row.supplierKey === c.supplierKey && row.procuringEntity === buyer,
        ).length;
        status = count >= medium ? "FIRED" : "NOT_FIRED";
      }
      return {
        status,
        reason,
        score: (count !== null && count >= high ? 1 : 0.5) as 0.5 | 1,
        inputs: {
          supplierName: c.supplierName,
          procuringEntity: buyer,
          category,
          fiscalYear: facts.fiscalYear,
          contractCount: count,
          status,
          reason,
        },
      };
    });
    const { status, reason } = combine(items);
    return {
      status,
      reason,
      score: worstScore(items),
      inputs: { contracts: items.map((i) => i.inputs) },
      evidence: contractAndTenderEvidence(facts),
    };
  },
};

// ------------------------------------------------------------------ E1.3

/**
 * funding-above-contract (ATTENTION), per project: more money was reported
 * paid than the recorded contracts are worth.
 *
 * A financing report's amount is that calendar year's running total, so the
 * years are added, never the reports: within a year only the latest report
 * counts. A year whose latest report has no amount makes the whole sum
 * unknown, because the missing year could be any size.
 */
export const fundingAboveContract: Rule = {
  id: "funding-above-contract",
  version: 1,
  category: "ATTENTION",
  indicator: { code: "E1.3", family: "E", weight: 3, critical: false, kind: "LEGAL", legalBasis: "Өгөгдлийн логик; ТБОНӨХБАҮХАтХ 40.1-40.2" },
  evaluate(facts) {
    const contractTotal = facts.contracts.reduce((sum, c) => sum + c.amountMnt, 0n);
    const latestByYear = new Map<number, ProgressFact>();
    for (const r of facts.progressReports) {
      const year = r.reportDate.getUTCFullYear();
      const seen = latestByYear.get(year);
      if (seen === undefined || r.reportDate.getTime() > seen.reportDate.getTime()) latestByYear.set(year, r);
    }
    const years = [...latestByYear.entries()].sort(([a], [b]) => a - b);
    const paidTotal = years.reduce((sum, [, r]) => sum + (r.paidAmountMnt ?? 0n), 0n);
    const inputs = {
      contractCount: facts.contracts.length,
      contractTotalMnt: contractTotal.toString(),
      years: years.map(([year, r]) => ({
        year,
        reportDate: iso(r.reportDate),
        paidAmountMnt: r.paidAmountMnt?.toString() ?? null,
      })),
      paidTotalMnt: paidTotal.toString(),
    };
    if (facts.contracts.length === 0 || contractTotal <= 0n) return notComputable("no_contract", inputs, []);
    if (years.length === 0) return notComputable("no_progress_report", inputs, []);
    if (years.some(([, r]) => r.paidAmountMnt === null)) return notComputable("no_paid_amount", inputs, []);
    const evidence = [...facts.contracts.map(contractEvidence), ...years.map(([, r]) => reportEvidence(r))];
    return { status: paidTotal > contractTotal ? "FIRED" : "NOT_FIRED", reason: null, inputs, evidence };
  },
};


// ========================================================================
// Indicators the Complaints and Blacklist tabs unlock (rules 30-32)
//
// Two of these are the workbook's "Чухал дохио": a critical indicator that
// scores 1 lifts a project to at least "Өндөр" whatever the index says
// (score.ts). Both rest on a record of something that happened, never on an
// absence: a tender nobody checked the complaints register for, and a
// supplier whose register we do not hold, are both "Тооцох боломжгүй".
// ========================================================================

const complaintEvidence = (c: ComplaintFact): Evidence => ({
  table: "complaints",
  ref: formatIsoDate(c.filedAt),
  sourceDocumentId: c.sourceDocumentId,
  sourcePage: c.sourcePage,
  // A complaint record is a published decision, not a row we verify ourselves.
  verificationStatus: "VERIFIED",
});

const blacklistEvidence = (b: BlacklistFact): Evidence => ({
  table: "blacklist",
  ref: `${b.supplierRegister} ${formatIsoDate(b.startsAt)}`,
  sourceDocumentId: b.sourceDocumentId,
  sourcePage: b.sourcePage,
  verificationStatus: "VERIFIED",
});

// ------------------------------------------------------------------ D1.1

/**
 * supplier-blacklisted (ATTENTION, critical), per contract: the company
 * holding it was on the published procurement blacklist on the day the
 * contract was signed.
 *
 * Matched on the register number only. A supplier we know by name alone is
 * never matched against the list: a wrong match here would say a real
 * company was barred, which no name comparison is good enough to claim.
 * Where the register itself was looked up in the registry by name, the card
 * says so.
 *
 * Absence from the list counts as "not barred" only because we hold the
 * list; with no list at all the rule cannot be computed.
 */
export const supplierBlacklisted: Rule = {
  id: "supplier-blacklisted",
  version: 1,
  category: "ATTENTION",
  indicator: { code: "D1.1", family: "D", weight: 3, critical: true, kind: "LEGAL", legalBasis: "ТБОНӨХБАҮХАтХ 7.1.8, 56.8" },
  evaluate(facts, _asOfDate, corpus) {
    if (facts.contracts.length === 0) return notComputable("no_contract", { contracts: [] }, []);
    if (!corpus.blacklist.held) return notComputable("no_blacklist", { contracts: [] }, []);
    const hits: BlacklistFact[] = [];
    const items = facts.contracts.map((c) => {
      let status: SignalStatus;
      let reason: string | null = null;
      let matched: BlacklistFact | null = null;
      if (c.supplierRegister === null) {
        status = "NOT_COMPUTABLE";
        reason = "no_supplier_register";
      } else if (c.signedAt === null) {
        status = "NOT_COMPUTABLE";
        reason = "no_signed_date";
      } else {
        const signed = c.signedAt.getTime();
        matched =
          (corpus.blacklist.byRegister.get(c.supplierRegister) ?? []).find(
            (b) => b.startsAt.getTime() <= signed && (b.endsAt === null || signed <= b.endsAt.getTime()),
          ) ?? null;
        if (matched !== null) hits.push(matched);
        status = matched !== null ? "FIRED" : "NOT_FIRED";
      }
      return {
        status,
        reason,
        inputs: {
          supplierName: c.supplierName,
          supplierRegister: c.supplierRegister,
          registerByName: c.registerByName,
          signedAt: iso(c.signedAt),
          barredFrom: iso(matched?.startsAt ?? null),
          barredUntil: iso(matched?.endsAt ?? null),
          blacklistName: matched?.supplierName ?? null,
          reasonGiven: matched?.reason ?? null,
          status,
          reason,
        },
      };
    });
    const { status, reason } = combine(items);
    return {
      status,
      reason,
      inputs: { contracts: items.map((i) => i.inputs) },
      evidence: [...facts.contracts.map(contractEvidence), ...hits.map(blacklistEvidence)],
    };
  },
};

// ------------------------------------------------------------------ A4.2

/**
 * contract-during-complaint (ATTENTION, critical), per contract: it was
 * signed while a complaint about its tender was still being decided.
 *
 * Only a tender whose complaints register was checked (`FOUND` or
 * `SEARCHED_NOT_FOUND`) can be decided: with no check, no complaint on
 * record is not the same as no complaint.
 */
export const contractDuringComplaint: Rule = {
  id: "contract-during-complaint",
  version: 1,
  category: "ATTENTION",
  indicator: { code: "A4.2", family: "A", weight: 3, critical: true, kind: "LEGAL", legalBasis: "ТБОНӨХБАҮХАтХ 30.3.2, 59.6-59.7" },
  evaluate(facts) {
    if (facts.contracts.length === 0) return notComputable("no_contract", { contracts: [] }, []);
    const open: ComplaintFact[] = [];
    const items = facts.contracts.map((c) => {
      const tender = tenderOf(facts, c);
      let status: SignalStatus;
      let reason: string | null = null;
      let during: ComplaintFact[] = [];
      if (tender === null) {
        status = "NOT_COMPUTABLE";
        reason = "no_tender_link";
      } else if (tender.complaintSearchStatus === "NOT_SEARCHED") {
        status = "NOT_COMPUTABLE";
        reason = "complaints_not_searched";
      } else if (c.signedAt === null) {
        status = "NOT_COMPUTABLE";
        reason = "no_signed_date";
      } else {
        const signed = c.signedAt.getTime();
        during = tender.complaints.filter(
          (q) => q.filedAt.getTime() < signed && (q.resolvedAt === null || signed < q.resolvedAt.getTime()),
        );
        open.push(...during);
        status = during.length > 0 ? "FIRED" : "NOT_FIRED";
      }
      return {
        status,
        reason,
        inputs: {
          tenderId: c.tenderId,
          supplierName: c.supplierName,
          signedAt: iso(c.signedAt),
          complaintSearchStatus: tender?.complaintSearchStatus ?? null,
          complaintsOpenWhenSigned: during.map((q) => ({ filedAt: iso(q.filedAt), resolvedAt: iso(q.resolvedAt) })),
          status,
          reason,
        },
      };
    });
    const { status, reason } = combine(items);
    return {
      status,
      reason,
      inputs: { contracts: items.map((i) => i.inputs) },
      evidence: [...contractAndTenderEvidence(facts), ...open.map(complaintEvidence)],
    };
  },
};

// ------------------------------------------------------------------ G1.8

/**
 * tender-complaint (ATTENTION), per tender: complaints were lodged about
 * it. An upheld one, or two or more of any kind, scores 1; a single
 * complaint that was dismissed or withdrawn scores 0.5. A complaint is not
 * a finding against anyone; it is a reason to read the file.
 */
export const tenderComplaint: Rule = {
  id: "tender-complaint",
  version: 1,
  category: "ATTENTION",
  indicator: { code: "G1.8", family: "G", weight: 1, critical: false, kind: "RISK", legalBasis: "ТБОНӨХБАҮХАтХ 57.1" },
  evaluate(facts) {
    if (facts.tenders.length === 0) return notComputable("no_tender", { tenders: [] }, []);
    const { high, medium } = SIGNAL_CONFIG.complaintCount;
    const shown: ComplaintFact[] = [];
    const items = facts.tenders.map((t) => {
      let status: SignalStatus;
      let reason: string | null = null;
      let score: 0.5 | 1 = 0.5;
      const upheld = t.complaints.filter((q) => q.outcome === "UPHELD").length;
      if (t.complaintSearchStatus === "NOT_SEARCHED") {
        status = "NOT_COMPUTABLE";
        reason = "complaints_not_searched";
      } else if (t.complaints.length < medium) {
        status = "NOT_FIRED";
      } else {
        shown.push(...t.complaints);
        score = upheld > 0 || t.complaints.length >= high ? 1 : 0.5;
        status = "FIRED";
      }
      return {
        status,
        reason,
        score,
        inputs: {
          tenderId: t.id,
          complaintSearchStatus: t.complaintSearchStatus,
          complaintCount: t.complaints.length,
          upheldCount: upheld,
          status,
          reason,
        },
      };
    });
    const { status, reason } = combine(items);
    return {
      status,
      reason,
      score: worstScore(items),
      inputs: { tenders: items.map((i) => i.inputs) },
      evidence: [...facts.tenders.map(tenderEvidence), ...shown.map(complaintEvidence)],
    };
  },
};

// ========================================================================
// Indicators the amendment and registry columns unlock (rules 33-40)
//
// deadline_extension_count, documents_amended_at, evaluation_extended,
// award_notice_search_status and retender_of on Tenders; extension_count,
// supplier_changed and supplier_founded_at on Contracts. As before, a
// missing column reads as blank and a blank is "not known": 0 and FALSE are
// findings somebody has to have made, and are never assumed.
// ========================================================================

// ------------------------------------------------------------------ A2.2

/**
 * late-document-amendment (ATTENTION), per tender: the tender documents
 * were last changed a few working days before the opening and the deadline
 * was never moved. The opening date stands in for the deadline, as it does
 * in the bidding-window rules.
 *
 * Only decided where the deadline is known never to have been extended.
 * With an extension on record we cannot tell whether it came before or
 * after the change, so the rule does not guess.
 */
export const lateDocumentAmendment: Rule = {
  id: "late-document-amendment",
  version: 1,
  category: "ATTENTION",
  indicator: { code: "A2.2", family: "A", weight: 1, critical: false, kind: "RISK", legalBasis: "ТБОНӨХБАҮХАтХ 11.12, 19.2" },
  evaluate(facts) {
    if (facts.tenders.length === 0) return notComputable("no_tender", { tenders: [] }, []);
    const { high, medium } = SIGNAL_CONFIG.lateAmendmentWorkingDays;
    const items = facts.tenders.map((t) => {
      let status: SignalStatus;
      let reason: string | null = null;
      let days: number | null = null;
      if (t.documentsAmendedAt === null) {
        status = "NOT_COMPUTABLE";
        reason = "no_amendment_date";
      } else if (t.openedAt === null) {
        status = "NOT_COMPUTABLE";
        reason = "no_opening_date";
      } else if (t.documentsAmendedAt.getTime() > t.openedAt.getTime()) {
        status = "NOT_COMPUTABLE";
        reason = "amendment_after_opening";
      } else if (t.deadlineExtensionCount === null) {
        status = "NOT_COMPUTABLE";
        reason = "no_extension_count";
      } else if (t.deadlineExtensionCount > 0) {
        status = "NOT_COMPUTABLE";
        reason = "extension_order_unknown";
      } else {
        days = workingDaysBetween(t.documentsAmendedAt, t.openedAt);
        status = days <= medium ? "FIRED" : "NOT_FIRED";
      }
      return {
        status,
        reason,
        score: (days !== null && days <= high ? 1 : 0.5) as 0.5 | 1,
        inputs: {
          tenderId: t.id,
          documentsAmendedAt: iso(t.documentsAmendedAt),
          openedAt: iso(t.openedAt),
          deadlineExtensionCount: t.deadlineExtensionCount,
          workingDays: days,
          status,
          reason,
        },
      };
    });
    const { status, reason } = combine(items);
    return {
      status,
      reason,
      score: worstScore(items),
      inputs: { tenders: items.map((i) => i.inputs) },
      evidence: facts.tenders.map(tenderEvidence),
    };
  },
};

// ------------------------------------------------------------------ A2.4

/**
 * deadline-extended-repeatedly (ATTENTION), per tender: the bid deadline
 * was moved later two or more times.
 */
export const deadlineExtendedRepeatedly: Rule = {
  id: "deadline-extended-repeatedly",
  version: 1,
  category: "ATTENTION",
  indicator: { code: "A2.4", family: "A", weight: 1, critical: false, kind: "RISK", legalBasis: "ТБОНӨХБАҮХАтХ 11.12" },
  evaluate(facts) {
    if (facts.tenders.length === 0) return notComputable("no_tender", { tenders: [] }, []);
    const { high, medium } = SIGNAL_CONFIG.deadlineExtensions;
    const items = facts.tenders.map((t) => {
      const count = t.deadlineExtensionCount;
      const status: SignalStatus = count === null ? "NOT_COMPUTABLE" : count >= medium ? "FIRED" : "NOT_FIRED";
      const reason = count === null ? "no_extension_count" : null;
      return {
        status,
        reason,
        score: (count !== null && count >= high ? 1 : 0.5) as 0.5 | 1,
        inputs: { tenderId: t.id, deadlineExtensionCount: count, status, reason },
      };
    });
    const { status, reason } = combine(items);
    return {
      status,
      reason,
      score: worstScore(items),
      inputs: { tenders: items.map((i) => i.inputs) },
      evidence: facts.tenders.map(tenderEvidence),
    };
  },
};

// ------------------------------------------------------------------ A3.2

/**
 * evaluation-unextended-over-limit (ATTENTION), per tender: the evaluation
 * ran past the limit of 24.1 and was not extended. An evaluation inside the
 * limit does not fire whatever the extension cell says; one past it is only
 * decided when the cell says TRUE or FALSE. An extended evaluation is
 * checked against the longer limit by long-evaluation (A3.3).
 */
export const evaluationUnextendedOverLimit: Rule = {
  id: "evaluation-unextended-over-limit",
  version: 1,
  category: "ATTENTION",
  indicator: { code: "A3.2", family: "A", weight: 1, critical: false, kind: "LEGAL", legalBasis: "ТБОНӨХБАҮХАтХ 24.1" },
  evaluate(facts) {
    if (facts.tenders.length === 0) return notComputable("no_tender", { tenders: [] }, []);
    const limit = SIGNAL_CONFIG.maxEvaluationWorkingDaysUnextended;
    const items = facts.tenders.map((t) => {
      let status: SignalStatus;
      let reason: string | null = null;
      let days: number | null = null;
      if (t.openedAt === null || t.awardedAt === null) {
        status = "NOT_COMPUTABLE";
        reason = "no_award_date";
      } else if (t.awardedAt.getTime() < t.openedAt.getTime()) {
        status = "NOT_COMPUTABLE";
        reason = "award_dates_inconsistent";
      } else {
        days = workingDaysBetween(t.openedAt, t.awardedAt);
        if (days <= limit || t.evaluationExtended === true) {
          status = "NOT_FIRED";
        } else if (t.evaluationExtended === null) {
          status = "NOT_COMPUTABLE";
          reason = "evaluation_extension_unknown";
        } else {
          status = "FIRED";
        }
      }
      return {
        status,
        reason,
        inputs: {
          tenderId: t.id,
          openedAt: iso(t.openedAt),
          awardedAt: iso(t.awardedAt),
          workingDays: days,
          limit,
          evaluationExtended: t.evaluationExtended,
          status,
          reason,
        },
      };
    });
    const { status, reason } = combine(items);
    return { status, reason, inputs: { tenders: items.map((i) => i.inputs) }, evidence: facts.tenders.map(tenderEvidence) };
  },
};

// ------------------------------------------------------------------ G1.4

/**
 * award-notice-not-found (DATA_GAP), per tender: the tender was awarded,
 * somebody looked for the award notice and did not find one. A blank notice
 * date alone never fires this; only award_notice_search_status =
 * SEARCHED_NOT_FOUND does. A notice that is not yet due (the award is
 * younger than the time 29.2 gives to publish it) does not fire either.
 */
export const awardNoticeNotFound: Rule = {
  id: "award-notice-not-found",
  version: 1,
  category: "DATA_GAP",
  indicator: { code: "G1.4", family: "G", weight: 2, critical: false, kind: "LEGAL", legalBasis: "ТБОНӨХБАҮХАтХ 28.3" },
  evaluate(facts, asOfDate) {
    if (facts.tenders.length === 0) return notComputable("no_tender", { tenders: [] }, []);
    const limit = SIGNAL_CONFIG.maxDaysAwardToNotice;
    const items = facts.tenders.map((t) => {
      let status: SignalStatus;
      let reason: string | null = null;
      const awarded = t.status === "AWARDED" || t.awardedAt !== null;
      const notDueYet = t.awardedAt !== null && workingDaysBetween(t.awardedAt, asOfDate) <= limit;
      if (t.awardNoticePublishedAt !== null || t.awardNoticeSearchStatus === "FOUND") {
        status = "NOT_FIRED";
      } else if (t.awardNoticeSearchStatus === "NOT_SEARCHED") {
        status = "NOT_COMPUTABLE";
        reason = "award_notice_not_searched";
      } else if (!awarded) {
        status = "NOT_COMPUTABLE";
        reason = "tender_not_awarded";
      } else {
        status = notDueYet ? "NOT_FIRED" : "FIRED";
      }
      return {
        status,
        reason,
        inputs: {
          tenderId: t.id,
          tenderStatus: t.status,
          awardedAt: iso(t.awardedAt),
          noticePublishedAt: iso(t.awardNoticePublishedAt),
          awardNoticeSearchStatus: t.awardNoticeSearchStatus,
          notDueYet,
          status,
          reason,
        },
      };
    });
    const { status, reason } = combine(items);
    return { status, reason, inputs: { tenders: items.map((i) => i.inputs) }, evidence: facts.tenders.map(tenderEvidence) };
  },
};

// ------------------------------------------------------------------ C1.5

/**
 * retender-after-valid-bids (ATTENTION), per re-announced tender: the
 * tender it repeats had at least one bid that met the requirements, and was
 * cancelled anyway. Scores 1 when the re-announcement was then won by a
 * company that was not among those qualifying bidders, 0.5 otherwise.
 *
 * "A different company" is decided cautiously: the winner counts as one of
 * the earlier bidders when either its register or its folded name matches,
 * so a company written two ways scores 0.5, not 1.
 *
 * A tender with no retender_of is not known to be a first announcement, so
 * it is not computed rather than counted as clean.
 */
export const retenderAfterValidBids: Rule = {
  id: "retender-after-valid-bids",
  version: 1,
  category: "ATTENTION",
  indicator: { code: "C1.5", family: "C", weight: 2, critical: false, kind: "RISK", legalBasis: "ТБОНӨХБАҮХАтХ 28.4" },
  evaluate(facts) {
    if (facts.tenders.length === 0) return notComputable("no_tender", { tenders: [] }, []);
    const cited = new Map<string, TenderFact>();
    const items = facts.tenders.map((t) => {
      let status: SignalStatus;
      let reason: string | null = null;
      let score: 0.5 | 1 = 0.5;
      let validBefore: number | null = null;
      let winnerName: string | null = null;
      let winnerBidBefore: boolean | null = null;
      const original = t.retenderOfId === null ? null : (facts.tenders.find((o) => o.id === t.retenderOfId) ?? null);
      if (t.retenderOfId === null) {
        status = "NOT_COMPUTABLE";
        reason = "retender_unknown";
      } else if (original === null) {
        status = "NOT_COMPUTABLE";
        reason = "original_tender_missing";
      } else {
        cited.set(t.id, t);
        cited.set(original.id, original);
        const valid = original.bids.filter((b) => b.evaluationStatus === "VALID");
        validBefore = valid.length;
        if (valid.length === 0) {
          // No qualifying bid on record: clean only if the record is whole.
          const whole = original.bidListStatus === "COMPLETE" && original.bids.every((b) => b.evaluationStatus !== "UNKNOWN");
          status = whole ? "NOT_FIRED" : "NOT_COMPUTABLE";
          reason = whole ? null : "bid_list_not_complete";
        } else {
          status = "FIRED";
          const winners = t.bids.filter((b) => b.isWinner);
          const winner = winners.length === 1 ? winners[0] : undefined;
          if (winner !== undefined) {
            winnerName = winner.supplierName;
            winnerBidBefore = valid.some(
              (b) => b.supplierKey === winner.supplierKey || b.supplierSimilarKey === winner.supplierSimilarKey,
            );
            // Only a complete list of the first round can show the winner was not in it.
            if (!winnerBidBefore && original.bidListStatus === "COMPLETE") score = 1;
          }
        }
      }
      return {
        status,
        reason,
        score,
        inputs: {
          tenderId: t.id,
          retenderOf: t.retenderOfId,
          originalStatus: original?.status ?? null,
          originalValidBidCount: validBefore,
          winnerName,
          winnerBidBefore,
          status,
          reason,
        },
      };
    });
    const { status, reason } = combine(items);
    const evidenceTenders = cited.size > 0 ? [...cited.values()] : facts.tenders;
    return {
      status,
      reason,
      score: worstScore(items),
      inputs: { tenders: items.map((i) => i.inputs) },
      evidence: evidenceTenders.map(tenderEvidence),
    };
  },
};

// ------------------------------------------------------------------ D3.1

/** Whole years from `from` to `to`, counting an anniversary only once it is reached. */
export function fullYearsBetween(from: Date, to: Date): number {
  let years = to.getUTCFullYear() - from.getUTCFullYear();
  const beforeAnniversary =
    to.getUTCMonth() < from.getUTCMonth() ||
    (to.getUTCMonth() === from.getUTCMonth() && to.getUTCDate() < from.getUTCDate());
  if (beforeAnniversary) years -= 1;
  return years;
}

/**
 * young-supplier (ATTENTION), per contract: the company was founded less
 * than a year (or less than three) before it signed. The law asks for three
 * years of experience (17.2); a younger winner is a reason to read how its
 * experience was assessed, not a finding that it had none.
 */
export const youngSupplier: Rule = {
  id: "young-supplier",
  version: 1,
  category: "ATTENTION",
  indicator: { code: "D3.1", family: "D", weight: 2, critical: false, kind: "RISK", legalBasis: "ТБОНӨХБАҮХАтХ 17.2" },
  evaluate(facts) {
    if (facts.contracts.length === 0) return notComputable("no_contract", { contracts: [] }, []);
    const { high, medium } = SIGNAL_CONFIG.youngSupplierYears;
    const items = facts.contracts.map((c) => {
      let status: SignalStatus;
      let reason: string | null = null;
      let years: number | null = null;
      if (c.supplierFoundedAt === null) {
        status = "NOT_COMPUTABLE";
        reason = "no_founding_date";
      } else if (c.signedAt === null) {
        status = "NOT_COMPUTABLE";
        reason = "no_signed_date";
      } else if (c.signedAt.getTime() < c.supplierFoundedAt.getTime()) {
        status = "NOT_COMPUTABLE";
        reason = "founded_after_contract";
      } else {
        years = fullYearsBetween(c.supplierFoundedAt, c.signedAt);
        status = years < medium ? "FIRED" : "NOT_FIRED";
      }
      return {
        status,
        reason,
        score: (years !== null && years < high ? 1 : 0.5) as 0.5 | 1,
        inputs: {
          supplierName: c.supplierName,
          supplierFoundedAt: iso(c.supplierFoundedAt),
          signedAt: iso(c.signedAt),
          fullYears: years,
          status,
          reason,
        },
      };
    });
    const { status, reason } = combine(items);
    return {
      status,
      reason,
      score: worstScore(items),
      inputs: { contracts: items.map((i) => i.inputs) },
      evidence: facts.contracts.map(contractEvidence),
    };
  },
};

// ------------------------------------------------------------ F1.1, F1.2

/**
 * contract-supplier-changed (ATTENTION), per contract: the sheet records
 * that the contract passed to a different company after it was signed
 * (40.2.2). Decided only where the cell says TRUE or FALSE.
 */
export const contractSupplierChanged: Rule = {
  id: "contract-supplier-changed",
  version: 1,
  category: "ATTENTION",
  indicator: { code: "F1.1", family: "F", weight: 3, critical: false, kind: "LEGAL", legalBasis: "ТБОНӨХБАҮХАтХ 40.2.2" },
  evaluate(facts) {
    if (facts.contracts.length === 0) return notComputable("no_contract", { contracts: [] }, []);
    const items = facts.contracts.map((c) => {
      const status: SignalStatus =
        c.supplierChanged === null ? "NOT_COMPUTABLE" : c.supplierChanged ? "FIRED" : "NOT_FIRED";
      const reason = c.supplierChanged === null ? "supplier_change_unknown" : null;
      return { status, reason, inputs: { supplierName: c.supplierName, supplierChanged: c.supplierChanged, status, reason } };
    });
    const { status, reason } = combine(items);
    return { status, reason, inputs: { contracts: items.map((i) => i.inputs) }, evidence: facts.contracts.map(contractEvidence) };
  },
};

/**
 * contract-extended-repeatedly (ATTENTION), per contract: its end date was
 * moved later two or more times. One recorded extension does not fire;
 * possibly-overdue already reads the extended end date.
 */
export const contractExtendedRepeatedly: Rule = {
  id: "contract-extended-repeatedly",
  version: 1,
  category: "ATTENTION",
  indicator: { code: "F1.2", family: "F", weight: 1, critical: false, kind: "RISK", legalBasis: "ТБОНӨХБАҮХАтХ 40.1" },
  evaluate(facts) {
    if (facts.contracts.length === 0) return notComputable("no_contract", { contracts: [] }, []);
    const { high, medium } = SIGNAL_CONFIG.contractExtensions;
    const items = facts.contracts.map((c) => {
      const count = c.extensionCount;
      const status: SignalStatus = count === null ? "NOT_COMPUTABLE" : count >= medium ? "FIRED" : "NOT_FIRED";
      const reason = count === null ? "no_contract_extension_count" : null;
      return {
        status,
        reason,
        score: (count !== null && count >= high ? 1 : 0.5) as 0.5 | 1,
        inputs: {
          supplierName: c.supplierName,
          extensionCount: count,
          endDate: iso(c.endDate),
          extendedEndDate: iso(c.extendedEndDate),
          status,
          reason,
        },
      };
    });
    const { status, reason } = combine(items);
    return {
      status,
      reason,
      score: worstScore(items),
      inputs: { contracts: items.map((i) => i.inputs) },
      evidence: facts.contracts.map(contractEvidence),
    };
  },
};

// ------------------------------------------------------------------ A3.1

const clock = (minutes: number): string =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

/**
 * late-opening (ATTENTION), per tender: the bids were opened more than an
 * hour after the deadline (23.1). Needs the deadline and the opening to the
 * minute; a date alone cannot show an hour's delay, so without both times
 * the rule does not decide — except that an opening on a later day than the
 * deadline is more than an hour late whatever the time of day.
 */
export const lateOpening: Rule = {
  id: "late-opening",
  version: 1,
  category: "ATTENTION",
  indicator: { code: "A3.1", family: "A", weight: 1, critical: false, kind: "LEGAL", legalBasis: "ТБОНӨХБАҮХАтХ 23.1" },
  evaluate(facts) {
    if (facts.tenders.length === 0) return notComputable("no_tender", { tenders: [] }, []);
    const limit = SIGNAL_CONFIG.maxMinutesDeadlineToOpening;
    const items = facts.tenders.map((t) => {
      let status: SignalStatus;
      let reason: string | null = null;
      let minutes: number | null = null;
      if (t.bidDeadlineAt === null) {
        status = "NOT_COMPUTABLE";
        reason = "no_bid_deadline";
      } else if (t.openedAt === null) {
        status = "NOT_COMPUTABLE";
        reason = "no_opening_date";
      } else if (t.openedMinutes === null) {
        // Midnight of the opening date is the earliest it can have happened.
        const atLeast = (t.openedAt.getTime() - t.bidDeadlineAt.getTime()) / 60_000;
        status = atLeast > limit ? "FIRED" : "NOT_COMPUTABLE";
        reason = atLeast > limit ? null : "no_opening_time";
      } else {
        minutes = (t.openedAt.getTime() + t.openedMinutes * 60_000 - t.bidDeadlineAt.getTime()) / 60_000;
        if (minutes < 0) {
          status = "NOT_COMPUTABLE";
          reason = "opening_before_deadline";
        } else {
          status = minutes > limit ? "FIRED" : "NOT_FIRED";
        }
      }
      return {
        status,
        reason,
        inputs: {
          tenderId: t.id,
          bidDeadlineAt: t.bidDeadlineAt === null ? null : t.bidDeadlineAt.toISOString().slice(0, 16).replace("T", " "),
          openedAt: iso(t.openedAt),
          openedTime: t.openedMinutes === null ? null : clock(t.openedMinutes),
          minutesAfterDeadline: minutes,
          limit,
          status,
          reason,
        },
      };
    });
    const { status, reason } = combine(items);
    return { status, reason, inputs: { tenders: items.map((i) => i.inputs) }, evidence: facts.tenders.map(tenderEvidence) };
  },
};

// ------------------------------------------------------------------ C1.2

/**
 * cancellation-reason-not-found (DATA_GAP), per tender: the tender ended
 * with no award (status CANCELLED), somebody looked for the published
 * reason and did not find one (28.4). The status alone never fires this:
 * only cancellation_reason_search_status = SEARCHED_NOT_FOUND does.
 *
 * The sheet has one status for a tender that ended without an award, so
 * "all bids rejected" and "cancelled" are not told apart here; either way
 * the law asks for the reason to be published.
 */
export const cancellationReasonNotFound: Rule = {
  id: "cancellation-reason-not-found",
  version: 1,
  category: "DATA_GAP",
  indicator: { code: "C1.2", family: "C", weight: 2, critical: false, kind: "LEGAL", legalBasis: "ТБОНӨХБАҮХАтХ 28.4" },
  evaluate(facts) {
    if (facts.tenders.length === 0) return notComputable("no_tender", { tenders: [] }, []);
    const items = facts.tenders.map((t) => {
      let status: SignalStatus;
      let reason: string | null = null;
      if (t.status === "UNKNOWN") {
        status = "NOT_COMPUTABLE";
        reason = "tender_status_unknown";
      } else if (t.status !== "CANCELLED") {
        status = "NOT_FIRED";
      } else if (t.cancellationReasonSearchStatus === "NOT_SEARCHED") {
        status = "NOT_COMPUTABLE";
        reason = "cancellation_reason_not_searched";
      } else {
        status = t.cancellationReasonSearchStatus === "SEARCHED_NOT_FOUND" ? "FIRED" : "NOT_FIRED";
      }
      return {
        status,
        reason,
        inputs: {
          tenderId: t.id,
          tenderStatus: t.status,
          cancellationReasonSearchStatus: t.cancellationReasonSearchStatus,
          status,
          reason,
        },
      };
    });
    const { status, reason } = combine(items);
    return { status, reason, inputs: { tenders: items.map((i) => i.inputs) }, evidence: facts.tenders.map(tenderEvidence) };
  },
};

// ========================================================================
// The core index (core.ts): two conditions no earlier rule tested
// ========================================================================

/**
 * award-without-contract (DATA_GAP), the other half of the core index's Ү1:
 * a tender was awarded, the contract was looked for and not found, and
 * contractDelayDays have passed since the award. Scores 1 from `high` days,
 * 0.5 from `medium`.
 *
 * It decides nothing unless the contract search is SEARCHED_NOT_FOUND: a
 * contract nobody looked for is not a broken trail. The award date is
 * awardedAt, else the day the award notice was published; a tender with
 * neither cannot be timed.
 */
export const awardWithoutContract: Rule = {
  id: "award-without-contract",
  version: 1,
  category: "DATA_GAP",
  indicator: null,
  evaluate(facts, asOfDate) {
    const awarded = facts.tenders.filter((t) => t.status === "AWARDED");
    const base = {
      asOfDate: formatIsoDate(asOfDate),
      contractCount: facts.contracts.length,
      contractSearchStatus: facts.search.contract,
    };
    // A recorded contract settles it, whatever is known about the tender.
    if (facts.contracts.length > 0) {
      return { status: "NOT_FIRED", reason: null, inputs: { ...base, tenders: [] }, evidence: facts.contracts.map(contractEvidence) };
    }
    if (facts.tenders.length === 0) return notComputable("no_tender", { ...base, tenders: [] }, []);
    if (awarded.length === 0) return notComputable("no_awarded_tender", { ...base, tenders: [] }, []);
    if (facts.search.contract !== "SEARCHED_NOT_FOUND") return notComputable("contract_not_searched", { ...base, tenders: [] }, []);
    const { high, medium } = SIGNAL_CONFIG.contractDelayDays;
    const items = awarded.map((t) => {
      const since = t.awardedAt ?? t.awardNoticePublishedAt;
      const days = since === null ? null : Math.floor((asOfDate.getTime() - since.getTime()) / DAY_MS);
      const status: SignalStatus = days === null ? "NOT_COMPUTABLE" : days >= medium ? "FIRED" : "NOT_FIRED";
      const reason = days === null ? "no_award_date" : null;
      return {
        status,
        reason,
        score: (days !== null && days >= high ? 1 : 0.5) as 0.5 | 1,
        inputs: { tenderId: t.id, awardedAt: iso(since), daysSinceAward: days, status, reason },
      };
    });
    const { status, reason } = combine(items);
    return {
      status,
      reason,
      score: worstScore(items),
      inputs: { ...base, tenders: items.map((i) => i.inputs) },
      evidence: awarded.map(tenderEvidence),
    };
  },
};

/**
 * handover-not-found (DATA_GAP), per contract, half of the core index's Ү14:
 * the effective end date (extendedEndDate ?? endDate) passed handoverDelayDays
 * ago, and the handover act was looked for and not found. Scores 1 from
 * `high` days, 0.5 from `medium`.
 *
 * possibly-overdue reports the same gap without the search: it is a note
 * about our data and scores nothing. This rule scores, so it needs somebody
 * to have looked. With handoverSearchStatus NOT_SEARCHED it does not decide,
 * however long ago the contract ended.
 */
export const handoverNotFound: Rule = {
  id: "handover-not-found",
  version: 1,
  category: "DATA_GAP",
  indicator: null,
  evaluate(facts, asOfDate) {
    if (facts.contracts.length === 0) {
      return notComputable("no_contract", { asOfDate: formatIsoDate(asOfDate), contracts: [] }, []);
    }
    const { high, medium } = SIGNAL_CONFIG.handoverDelayDays;
    const items = facts.contracts.map((c) => {
      const effectiveEnd = c.extendedEndDate ?? c.endDate;
      let status: SignalStatus;
      let reason: string | null = null;
      let daysPastEnd: number | null = null;
      if (c.handedOverAt !== null) status = "NOT_FIRED";
      else if (effectiveEnd === null) {
        status = "NOT_COMPUTABLE";
        reason = "no_end_date";
      } else {
        daysPastEnd = Math.floor((asOfDate.getTime() - effectiveEnd.getTime()) / DAY_MS);
        if (daysPastEnd < medium) status = "NOT_FIRED";
        else if (c.handoverSearchStatus !== "SEARCHED_NOT_FOUND") {
          status = "NOT_COMPUTABLE";
          reason = "handover_not_searched";
        } else status = "FIRED";
      }
      return {
        status,
        reason,
        score: (daysPastEnd !== null && daysPastEnd >= high ? 1 : 0.5) as 0.5 | 1,
        inputs: {
          tenderId: c.tenderId,
          supplierName: c.supplierName,
          effectiveEndDate: iso(effectiveEnd),
          handedOverAt: iso(c.handedOverAt),
          handoverSearchStatus: c.handoverSearchStatus,
          daysPastEnd,
          status,
          reason,
        },
      };
    });
    const { status, reason } = combine(items);
    return {
      status,
      reason,
      score: worstScore(items),
      inputs: { asOfDate: formatIsoDate(asOfDate), contracts: items.map((i) => i.inputs) },
      evidence: facts.contracts.map(contractEvidence),
    };
  },
};

/**
 * Every project rule, in the order the methodology page lists them: the
 * four of the spec, the four added after it, then the workbook indicators.
 */
export const RULES: readonly Rule[] = [
  tenderUnverified,
  progressStale,
  weakCompetitionNearBudget,
  possiblyOverdue,
  shortBiddingWindow,
  contractAboveTenderBudget,
  contractBeforeTenderOpening,
  winnerNotLowestBid,
  longBiddingWindow,
  fundingBeforeContract,
  yearEndTender,
  nonOpenMethod,
  singleBidder,
  mostBiddersEliminated,
  bidPricesClustered,
  contractNearTenderBudget,
  contractFarAboveSupplierHistory,
  supplierEarlierContractUnfinished,
  contractWithoutTender,
  tenderOpeningNotPublished,
  fundingWithoutContract,
  budgetWithoutTender,
  longEvaluation,
  shortEvaluation,
  contractSoonAfterNotice,
  awardNoticeLate,
  supplierCategoryShare,
  supplierRepeatInCategory,
  fundingAboveContract,
  supplierBlacklisted,
  contractDuringComplaint,
  tenderComplaint,
  lateDocumentAmendment,
  deadlineExtendedRepeatedly,
  evaluationUnextendedOverLimit,
  awardNoticeNotFound,
  retenderAfterValidBids,
  youngSupplier,
  contractSupplierChanged,
  contractExtendedRepeatedly,
  lateOpening,
  cancellationReasonNotFound,
  awardWithoutContract,
  handoverNotFound,
];
