import { describe, expect, it } from "vitest";
import { parseIsoDate } from "@/lib/dates";
import { validateDataset } from "@/lib/import/validate";
import { SIGNAL_CONFIG } from "@/lib/signals/config";
import { computeSignals, evaluateProject } from "@/lib/signals/engine";
import { POSSIBLY_OVERDUE_TEXT, describeSignal } from "@/lib/signals/messages";
import {
  RULES,
  contractAboveTenderBudget,
  contractBeforeTenderOpening,
  possiblyOverdue,
  progressStale,
  shortBiddingWindow,
  tenderUnverified,
  weakCompetitionNearBudget,
  winnerNotLowestBid,
} from "@/lib/signals/rules";
import type {
  BidFact,
  BudgetLineFact,
  ContractFact,
  ProgressFact,
  ProjectFacts,
  Rule,
  SignalResult,
  TenderFact,
} from "@/lib/signals/types";
import { sampleRaw } from "./helpers";

const AS_OF = d("2026-11-14");

function d(text: string): Date {
  const date = parseIsoDate(text);
  if (!date) throw new Error(`bad test date ${text}`);
  return date;
}

// ---------------------------------------------------------------- builders

function budgetLine(over: Partial<BudgetLineFact> = {}): BudgetLineFact {
  return {
    kind: "APPROVED",
    amountScope: "TOTAL_COST",
    budgetLevel: "DISTRICT",
    amountMnt: 300_000_000n,
    decidedAt: d("2025-12-10"),
    sourceDocumentId: "SRC-BUDGET",
    sourcePage: "4",
    verificationStatus: "VERIFIED",
    ...over,
  };
}

function bid(evaluationStatus: BidFact["evaluationStatus"], isWinner = false): BidFact {
  return { supplierName: `Company ${evaluationStatus}`, priceMnt: 298_000_000n, evaluationStatus, isWinner, sourceDocumentId: "SRC-BIDS" };
}

function tender(over: Partial<TenderFact> = {}): TenderFact {
  return {
    id: "T-1",
    budgetAmountMnt: 300_000_000n,
    bidListStatus: "COMPLETE",
    reportedBidderCount: 3,
    publishedAt: d("2026-04-01"),
    openedAt: d("2026-05-04"),
    sourceDocumentId: "SRC-TENDER",
    verificationStatus: "VERIFIED",
    bids: [bid("VALID", true), bid("ELIMINATED"), bid("ELIMINATED")],
    ...over,
  };
}

function contract(over: Partial<ContractFact> = {}): ContractFact {
  return {
    tenderId: "T-1",
    supplierName: "Company VALID",
    amountMnt: 298_000_000n,
    signedAt: d("2026-06-01"),
    startDate: d("2026-07-01"),
    endDate: d("2026-12-31"),
    extendedEndDate: null,
    handedOverAt: null,
    sourceDocumentId: "SRC-CONTRACT",
    sourcePage: "1",
    verificationStatus: "VERIFIED",
    ...over,
  };
}

function report(date: string, over: Partial<ProgressFact> = {}): ProgressFact {
  return {
    reportDate: d(date),
    fundsPaid: true,
    sourceDocumentId: `SRC-REPORT-${date}`,
    sourcePage: null,
    verificationStatus: "VERIFIED",
    ...over,
  };
}

function project(over: Partial<ProjectFacts> = {}): ProjectFacts {
  return { projectId: "P-1", budgetLines: [], tenders: [], contracts: [], progressReports: [], ...over };
}

/** Runs one rule through the engine (REJECTED filtering and the UNVERIFIED flag included). */
function run(rule: Rule, facts: ProjectFacts, asOf: Date = AS_OF): SignalResult {
  const [result] = evaluateProject(facts, asOf, [rule]);
  return result!;
}

// ------------------------------------------------------------------ rule 1

describe("tender-unverified", () => {
  it("FIRED: a budget line but no VERIFIED tender", () => {
    const r = run(tenderUnverified, project({ budgetLines: [budgetLine()], tenders: [tender({ verificationStatus: "UNVERIFIED" })] }));
    expect(r).toMatchObject({ status: "FIRED", category: "DATA_GAP", basedOnUnverified: false });
  });

  it("NOT_FIRED: a VERIFIED tender exists", () => {
    const r = run(tenderUnverified, project({ budgetLines: [budgetLine()], tenders: [tender()] }));
    expect(r).toMatchObject({ status: "NOT_FIRED", basedOnUnverified: false });
  });

  it("NOT_COMPUTABLE: no budget line", () => {
    const r = run(tenderUnverified, project({ tenders: [tender({ verificationStatus: "UNVERIFIED" })] }));
    expect(r).toMatchObject({ status: "NOT_COMPUTABLE", reason: "no_budget_line" });
  });

  it("ignores a REJECTED tender and a REJECTED budget line", () => {
    expect(run(tenderUnverified, project({ budgetLines: [budgetLine()], tenders: [tender({ verificationStatus: "REJECTED" })] })).status).toBe("FIRED");
    expect(run(tenderUnverified, project({ budgetLines: [budgetLine({ verificationStatus: "REJECTED" })] })).status).toBe("NOT_COMPUTABLE");
  });

  it("flags a result that rests only on UNVERIFIED budget lines", () => {
    const r = run(tenderUnverified, project({ budgetLines: [budgetLine({ verificationStatus: "UNVERIFIED", sourceDocumentId: "SRC-U" })] }));
    expect(r).toMatchObject({ status: "FIRED", basedOnUnverified: true, unverifiedSourceIds: ["SRC-U"] });
  });

  it("does not flag it when a VERIFIED budget line supports it too", () => {
    const r = run(
      tenderUnverified,
      project({ budgetLines: [budgetLine(), budgetLine({ verificationStatus: "UNVERIFIED", sourceDocumentId: "SRC-U" })] }),
    );
    expect(r).toMatchObject({ status: "FIRED", basedOnUnverified: false, unverifiedSourceIds: [] });
  });
});

// ------------------------------------------------------------------ rule 2

describe("progress-stale", () => {
  const started = contract({ startDate: d("2026-05-01") });

  it("FIRED: work started, no handover, no progress report", () => {
    const r = run(progressStale, project({ contracts: [started] }));
    expect(r).toMatchObject({ status: "FIRED", category: "DATA_GAP" });
    expect(r.inputs).toMatchObject({ latestReportDate: null, staleBefore: "2026-08-16" });
  });

  it("FIRED: the latest report is older than 90 days", () => {
    const r = run(progressStale, project({ contracts: [started], progressReports: [report("2026-08-15"), report("2026-06-01")] }));
    expect(r.status).toBe("FIRED");
    expect(r.inputs.latestReportDate).toBe("2026-08-15");
  });

  it("NOT_FIRED: the latest report is exactly 90 days old", () => {
    expect(run(progressStale, project({ contracts: [started], progressReports: [report("2026-08-16")] })).status).toBe("NOT_FIRED");
  });

  it("NOT_FIRED: handed over, or not started yet as of asOfDate", () => {
    expect(run(progressStale, project({ contracts: [contract({ handedOverAt: d("2026-10-01") })] })).status).toBe("NOT_FIRED");
    expect(run(progressStale, project({ contracts: [contract({ startDate: d("2026-12-01") })] })).status).toBe("NOT_FIRED");
  });

  it("NOT_COMPUTABLE: no contract, or no start date (work may have started)", () => {
    expect(run(progressStale, project({ progressReports: [report("2026-10-31")] }))).toMatchObject({ status: "NOT_COMPUTABLE", reason: "no_contract" });
    const noStart = contract({ startDate: null, endDate: null });
    expect(run(progressStale, project({ contracts: [noStart] }))).toMatchObject({ status: "NOT_COMPUTABLE", reason: "no_start_date" });
  });

  it("uses only report dates: the result is the same at 0 % and 100 %", () => {
    // ProgressFact has no percent at all; this documents that on purpose.
    const facts = project({ contracts: [started], progressReports: [report("2026-10-31")] });
    expect(Object.keys(facts.progressReports[0]!)).not.toContain("percent");
    expect(run(progressStale, facts).status).toBe("NOT_FIRED");
  });

  it("counts an UNVERIFIED progress report and flags the result", () => {
    const facts = project({
      contracts: [started],
      progressReports: [report("2026-10-31", { verificationStatus: "UNVERIFIED", sourceDocumentId: "SRC-472" })],
    });
    expect(run(progressStale, facts)).toMatchObject({
      status: "NOT_FIRED",
      basedOnUnverified: true,
      unverifiedSourceIds: ["SRC-472"],
    });
  });

  it("ignores a REJECTED progress report", () => {
    const facts = project({ contracts: [started], progressReports: [report("2026-10-31", { verificationStatus: "REJECTED" })] });
    expect(run(progressStale, facts)).toMatchObject({ status: "FIRED", basedOnUnverified: false });
    expect(run(progressStale, facts).inputs.latestReportDate).toBeNull();
  });

  it("counts an UNVERIFIED contract and flags the result", () => {
    const facts = project({ contracts: [contract({ startDate: d("2026-05-01"), verificationStatus: "UNVERIFIED", sourceDocumentId: "SRC-C" })] });
    expect(run(progressStale, facts)).toMatchObject({ status: "FIRED", basedOnUnverified: true, unverifiedSourceIds: ["SRC-C"] });
  });

  it("ignores a REJECTED contract", () => {
    const facts = project({ contracts: [contract({ startDate: d("2026-05-01"), verificationStatus: "REJECTED" })] });
    expect(run(progressStale, facts)).toMatchObject({ status: "NOT_COMPUTABLE", reason: "no_contract" });
  });
});

// ------------------------------------------------------------------ rule 3

describe("weak-competition-near-budget", () => {
  const chain = (over: { tender?: Partial<TenderFact>; contract?: Partial<ContractFact> } = {}) =>
    project({ tenders: [tender(over.tender)], contracts: [contract(over.contract)] });

  it("FIRED: complete list, one valid bid, contract at 99.3 % of the budget", () => {
    const r = run(weakCompetitionNearBudget, chain());
    expect(r).toMatchObject({ status: "FIRED", category: "ATTENTION", basedOnUnverified: false });
    expect(r.inputs).toMatchObject({
      thresholdPercent: 98,
      tenders: [{ tenderId: "T-1", contractAmountMnt: "298000000", tenderBudgetMnt: "300000000", ratioPercent: 99.3, validBidCount: 1 }],
    });
  });

  it("compares the threshold exactly: 98.00 % fires, 97.99 % does not", () => {
    expect(run(weakCompetitionNearBudget, chain({ contract: { amountMnt: 294_000_000n } })).status).toBe("FIRED");
    const below = run(weakCompetitionNearBudget, chain({ contract: { amountMnt: 293_970_000n } }));
    expect(below.status).toBe("NOT_FIRED");
    expect(below.inputs).toMatchObject({ tenders: [{ ratioPercent: 97.9 }] });
  });

  it("NOT_FIRED: below the threshold, zero valid bids, or several valid bids", () => {
    expect(run(weakCompetitionNearBudget, chain({ contract: { amountMnt: 250_000_000n } })).status).toBe("NOT_FIRED");
    expect(run(weakCompetitionNearBudget, chain({ tender: { bids: [bid("ELIMINATED"), bid("ELIMINATED")] } })).status).toBe("NOT_FIRED");
    expect(run(weakCompetitionNearBudget, chain({ tender: { bids: [bid("VALID", true), bid("VALID")] } })).status).toBe("NOT_FIRED");
  });

  it("never counts UNKNOWN bids as valid", () => {
    const r = run(weakCompetitionNearBudget, chain({ tender: { bids: [bid("VALID", true), bid("UNKNOWN"), bid("UNKNOWN")] } }));
    expect(r.status).toBe("FIRED");
    expect(r.inputs).toMatchObject({ tenders: [{ validBidCount: 1 }] });
  });

  it("NOT_COMPUTABLE: the bid list is not COMPLETE (every new tender today is UNKNOWN)", () => {
    expect(run(weakCompetitionNearBudget, chain({ tender: { bidListStatus: "UNKNOWN" } }))).toMatchObject({ status: "NOT_COMPUTABLE", reason: "bid_list_not_complete" });
    expect(run(weakCompetitionNearBudget, chain({ tender: { bidListStatus: "PARTIAL" } }))).toMatchObject({ status: "NOT_COMPUTABLE", reason: "bid_list_not_complete" });
  });

  it("NOT_COMPUTABLE: no tender, no contract, no tender budget", () => {
    expect(run(weakCompetitionNearBudget, project())).toMatchObject({ status: "NOT_COMPUTABLE", reason: "no_tender" });
    expect(run(weakCompetitionNearBudget, project({ tenders: [tender()] }))).toMatchObject({ status: "NOT_COMPUTABLE", reason: "no_contract" });
    expect(run(weakCompetitionNearBudget, chain({ tender: { budgetAmountMnt: null } }))).toMatchObject({ status: "NOT_COMPUTABLE", reason: "no_tender_budget" });
  });

  it("NOT_COMPUTABLE: a tender with several contracts, or a contract without a tender link", () => {
    const two = project({ tenders: [tender()], contracts: [contract(), contract({ amountMnt: 1n })] });
    expect(run(weakCompetitionNearBudget, two)).toMatchObject({ status: "NOT_COMPUTABLE", reason: "multiple_contracts" });
    const unlinkedOnly = project({ tenders: [tender()], contracts: [contract({ tenderId: null })] });
    expect(run(weakCompetitionNearBudget, unlinkedOnly)).toMatchObject({ status: "NOT_COMPUTABLE", reason: "ambiguous_contract_link" });
    const both = project({ tenders: [tender()], contracts: [contract(), contract({ tenderId: null })] });
    expect(run(weakCompetitionNearBudget, both)).toMatchObject({ status: "NOT_COMPUTABLE", reason: "ambiguous_contract_link" });
  });

  it("with several tenders: any FIRED fires, and NOT_FIRED never hides an uncomputable tender", () => {
    const fired = tender();
    const quiet = tender({ id: "T-2", bids: [bid("VALID", true), bid("VALID")] });
    const unknown = tender({ id: "T-3", bidListStatus: "UNKNOWN" });
    expect(run(weakCompetitionNearBudget, project({ tenders: [fired, unknown], contracts: [contract()] })).status).toBe("FIRED");
    expect(run(weakCompetitionNearBudget, project({ tenders: [quiet, unknown] }))).toMatchObject({ status: "NOT_COMPUTABLE", reason: "bid_list_not_complete" });
    expect(run(weakCompetitionNearBudget, project({ tenders: [quiet] })).status).toBe("NOT_FIRED");
  });

  it("counts an UNVERIFIED contract and flags the result", () => {
    const r = run(weakCompetitionNearBudget, chain({ contract: { verificationStatus: "UNVERIFIED", sourceDocumentId: "SRC-C" } }));
    expect(r).toMatchObject({ status: "FIRED", basedOnUnverified: true, unverifiedSourceIds: ["SRC-C"] });
  });

  it("flags an UNVERIFIED tender with its source", () => {
    const r = run(weakCompetitionNearBudget, chain({ tender: { verificationStatus: "UNVERIFIED", sourceDocumentId: "SRC-T" } }));
    expect(r).toMatchObject({ status: "FIRED", basedOnUnverified: true, unverifiedSourceIds: ["SRC-T"] });
  });

  it("ignores a REJECTED contract and a REJECTED tender (with its bids)", () => {
    expect(run(weakCompetitionNearBudget, chain({ contract: { verificationStatus: "REJECTED" } }))).toMatchObject({ status: "NOT_COMPUTABLE", reason: "no_contract" });
    expect(run(weakCompetitionNearBudget, chain({ tender: { verificationStatus: "REJECTED" } }))).toMatchObject({ status: "NOT_COMPUTABLE", reason: "no_tender" });
  });
});

// ------------------------------------------------------------------ rule 4

describe("possibly-overdue", () => {
  it("FIRED as a DATA_GAP: the end date has passed and no handover is recorded", () => {
    const r = run(possiblyOverdue, project({ contracts: [contract({ endDate: d("2026-10-31") })] }));
    expect(r).toMatchObject({ status: "FIRED", category: "DATA_GAP", ruleVersion: 2 });
    expect(r.inputs).toMatchObject({ asOfDate: "2026-11-14", contracts: [{ effectiveEndDate: "2026-10-31", handedOverAt: null }] });
  });

  it("uses the extended end date when there is one", () => {
    const extended = contract({ endDate: d("2026-08-31"), extendedEndDate: d("2026-12-15") });
    expect(run(possiblyOverdue, project({ contracts: [extended] })).status).toBe("NOT_FIRED");
    const passed = contract({ endDate: d("2026-08-31"), extendedEndDate: d("2026-10-15") });
    expect(run(possiblyOverdue, project({ contracts: [passed] })).status).toBe("FIRED");
  });

  it("NOT_FIRED: handed over, or the end date is today or later", () => {
    expect(run(possiblyOverdue, project({ contracts: [contract({ endDate: d("2026-10-31"), handedOverAt: d("2026-10-28") })] })).status).toBe("NOT_FIRED");
    expect(run(possiblyOverdue, project({ contracts: [contract({ endDate: AS_OF })] })).status).toBe("NOT_FIRED");
  });

  it("NOT_COMPUTABLE: no contract, or a contract with no end date (the 8 Shilen Dans contracts)", () => {
    expect(run(possiblyOverdue, project())).toMatchObject({ status: "NOT_COMPUTABLE", reason: "no_contract" });
    const undated = contract({ startDate: null, endDate: null, verificationStatus: "UNVERIFIED", sourceDocumentId: "SRC-472" });
    expect(run(possiblyOverdue, project({ contracts: [undated] }))).toMatchObject({
      status: "NOT_COMPUTABLE",
      reason: "no_end_date",
      basedOnUnverified: false,
      unverifiedSourceIds: [],
    });
  });

  it("says only that the end date passed and no handover document was found", () => {
    const r = run(possiblyOverdue, project({ contracts: [contract({ endDate: d("2025-11-25") })] }));
    const text = describeSignal(r);
    expect(text).toEqual({
      title: "Гэрээний хугацаа дууссан, хүлээлцсэн баримт олдоогүй",
      lines: ["Гэрээний дуусах огноо: 2025-11-25"],
      reason: null,
    });
    // Nothing that says or implies late or unfinished work.
    for (const line of [text.title, ...text.lines]) {
      expect(line).not.toMatch(/хоцор|хоцрогд|хэтэр|дуусаагүй|гүйцээгүй|саатал|зөрчил/i);
    }
  });

  it("names the extended end date and the original one", () => {
    const r = run(possiblyOverdue, project({ contracts: [contract({ endDate: d("2026-08-31"), extendedEndDate: d("2026-10-15") })] }));
    expect(describeSignal(r).lines).toEqual(["Гэрээний сунгасан дуусах огноо: 2026-10-15 (анхны огноо 2026-08-31)"]);
  });

  it("adds financing paid after the end date as a supporting fact, without changing the category", () => {
    const facts = project({
      contracts: [contract({ endDate: d("2025-11-25"), verificationStatus: "UNVERIFIED", sourceDocumentId: "SRC-203" })],
      progressReports: [report("2026-10-31", { verificationStatus: "UNVERIFIED", sourceDocumentId: "SRC-472", sourcePage: "№ 2 мөр" })],
    });
    const r = run(possiblyOverdue, facts);
    expect(r).toMatchObject({ status: "FIRED", category: "DATA_GAP", basedOnUnverified: true, unverifiedSourceIds: ["SRC-203"] });
    expect(r.inputs).toMatchObject({
      contracts: [
        {
          fundingReportsAfterEnd: [
            { reportDate: "2026-10-31", sourceDocumentId: "SRC-472", sourcePage: "№ 2 мөр", verificationStatus: "UNVERIFIED" },
          ],
        },
      ],
    });
    expect(describeSignal(r).lines).toEqual([
      "Гэрээний дуусах огноо: 2025-11-25",
      POSSIBLY_OVERDUE_TEXT.fundedAfterEnd(["2026-10-31"]),
    ]);
    expect(POSSIBLY_OVERDUE_TEXT.fundedAfterEnd(["2026-10-31"])).toContain("хугацаа дууссанаас хойш санхүүжилт олгогдсон");
  });

  it("claims financing after the end date only when a report proves it", () => {
    const end = { endDate: d("2025-11-25") };
    const funding = (reports: ProgressFact[], over: Partial<ContractFact> = end) =>
      run(possiblyOverdue, project({ contracts: [contract(over)], progressReports: reports })).inputs;
    // Nothing was paid (0 %).
    expect(funding([report("2026-10-31", { fundsPaid: false })])).toMatchObject({ contracts: [{ fundingReportsAfterEnd: [] }] });
    // Same calendar year as the end date: the year's money may predate it.
    expect(funding([report("2026-10-31")], { endDate: d("2026-03-01") })).toMatchObject({ contracts: [{ fundingReportsAfterEnd: [] }] });
    // A REJECTED report is ignored.
    expect(funding([report("2026-10-31", { verificationStatus: "REJECTED" })])).toMatchObject({ contracts: [{ fundingReportsAfterEnd: [] }] });
    // The extended end date is the one compared.
    expect(funding([report("2026-10-31")], { endDate: d("2025-08-31"), extendedEndDate: d("2026-02-01") })).toMatchObject({
      contracts: [{ fundingReportsAfterEnd: [] }],
    });
  });

  it("gives the reason when it cannot be computed", () => {
    expect(describeSignal(run(possiblyOverdue, project()))).toEqual({
      title: POSSIBLY_OVERDUE_TEXT.fired,
      lines: [],
      reason: "Гэрээ байхгүй.",
    });
  });

  it("does not read progress: a 100 % financial report does not mean the work is finished", () => {
    const facts = project({ contracts: [contract({ endDate: d("2025-11-25") })], progressReports: [report("2026-10-31")] });
    expect(run(possiblyOverdue, facts).status).toBe("FIRED");
    expect(run(possiblyOverdue, { ...facts, progressReports: [] }).status).toBe("FIRED");
  });

  it("counts an UNVERIFIED contract and flags the result", () => {
    const facts = project({ contracts: [contract({ endDate: d("2025-11-25"), verificationStatus: "UNVERIFIED", sourceDocumentId: "SRC-203" })] });
    expect(run(possiblyOverdue, facts)).toMatchObject({ status: "FIRED", basedOnUnverified: true, unverifiedSourceIds: ["SRC-203"] });
  });

  it("flags NOT_FIRED too when it rests on an UNVERIFIED contract", () => {
    const facts = project({ contracts: [contract({ endDate: d("2026-12-30"), verificationStatus: "UNVERIFIED", sourceDocumentId: "SRC-201" })] });
    expect(run(possiblyOverdue, facts)).toMatchObject({ status: "NOT_FIRED", basedOnUnverified: true, unverifiedSourceIds: ["SRC-201"] });
  });

  it("ignores a REJECTED contract", () => {
    const facts = project({ contracts: [contract({ endDate: d("2025-11-25"), verificationStatus: "REJECTED" })] });
    expect(run(possiblyOverdue, facts)).toMatchObject({ status: "NOT_COMPUTABLE", reason: "no_contract" });
  });
});

// ------------------------------------------------------------------ rule 5

describe("short-bidding-window", () => {
  const window = (publishedAt: string | null, openedAt: string | null, over: Partial<TenderFact> = {}) =>
    project({ tenders: [tender({ publishedAt: publishedAt ? d(publishedAt) : null, openedAt: openedAt ? d(openedAt) : null, ...over })] });

  it("FIRED: fewer days than the minimum between publication and opening", () => {
    const r = run(shortBiddingWindow, window("2026-04-01", "2026-04-07"));
    expect(r).toMatchObject({ status: "FIRED", category: "ATTENTION", basedOnUnverified: false });
    expect(r.inputs).toMatchObject({ minDays: SIGNAL_CONFIG.minBiddingDays, tenders: [{ days: 6 }] });
    expect(describeSignal(r).lines).toEqual(["2026-04-01 → 2026-04-07: 6 хоног < 7 хоног"]);
  });

  it("NOT_FIRED: exactly the minimum, or more", () => {
    expect(run(shortBiddingWindow, window("2026-04-01", "2026-04-08")).status).toBe("NOT_FIRED");
    expect(run(shortBiddingWindow, window("2026-04-01", "2026-05-04")).status).toBe("NOT_FIRED");
  });

  it("NOT_COMPUTABLE: no tender, a missing date, or an opening dated before the publication", () => {
    expect(run(shortBiddingWindow, project())).toMatchObject({ status: "NOT_COMPUTABLE", reason: "no_tender" });
    expect(run(shortBiddingWindow, window(null, "2026-04-08")).reason).toBe("no_tender_dates");
    expect(run(shortBiddingWindow, window("2026-04-01", null)).reason).toBe("no_tender_dates");
    expect(run(shortBiddingWindow, window("2026-04-08", "2026-04-01")).reason).toBe("tender_dates_inconsistent");
  });

  it("a short tender fires even when another tender cannot be computed", () => {
    const facts = project({
      tenders: [tender({ id: "T-1", openedAt: null }), tender({ id: "T-2", publishedAt: d("2026-04-01"), openedAt: d("2026-04-03") })],
    });
    expect(run(shortBiddingWindow, facts).status).toBe("FIRED");
  });

  it("UNVERIFIED tenders count and are flagged; REJECTED ones are ignored", () => {
    const flagged = run(shortBiddingWindow, window("2026-04-01", "2026-04-03", { verificationStatus: "UNVERIFIED", sourceDocumentId: "SRC-UNV" }));
    expect(flagged).toMatchObject({ status: "FIRED", basedOnUnverified: true, unverifiedSourceIds: ["SRC-UNV"] });
    const rejected = run(shortBiddingWindow, window("2026-04-01", "2026-04-03", { verificationStatus: "REJECTED" }));
    expect(rejected).toMatchObject({ status: "NOT_COMPUTABLE", reason: "no_tender" });
  });
});

// ------------------------------------------------------------------ rule 6

describe("contract-above-tender-budget", () => {
  const facts = (amountMnt: bigint, over: Partial<ProjectFacts> = {}) => project({ tenders: [tender()], contracts: [contract({ amountMnt })], ...over });

  it("FIRED: the contract is greater than the tender budget", () => {
    const r = run(contractAboveTenderBudget, facts(300_000_001n));
    expect(r).toMatchObject({ status: "FIRED", category: "ATTENTION" });
    expect(r.inputs).toMatchObject({ contracts: [{ contractAmountMnt: "300000001", tenderBudgetMnt: "300000000", differenceMnt: "1" }] });
    expect(describeSignal(r).lines).toEqual(["Гэрээ 300,000,001 ₮ > тендерийн төсөвт өртөг 300,000,000 ₮ (зөрүү 1 ₮)"]);
    expect(r.evidence.map((e) => e.table)).toEqual(["contracts", "tenders"]);
  });

  it("NOT_FIRED: equal to the budget, or below it", () => {
    expect(run(contractAboveTenderBudget, facts(300_000_000n)).status).toBe("NOT_FIRED");
    expect(run(contractAboveTenderBudget, facts(298_000_000n)).status).toBe("NOT_FIRED");
  });

  it("NOT_COMPUTABLE: no contract, no tender link, no tender budget, several contracts on one tender", () => {
    expect(run(contractAboveTenderBudget, project({ tenders: [tender()] })).reason).toBe("no_contract");
    expect(run(contractAboveTenderBudget, facts(1n, { contracts: [contract({ tenderId: null })] })).reason).toBe("no_tender_link");
    expect(run(contractAboveTenderBudget, facts(1n, { contracts: [contract({ tenderId: "T-OTHER" })] })).reason).toBe("no_tender_link");
    expect(run(contractAboveTenderBudget, facts(1n, { tenders: [tender({ budgetAmountMnt: null })] })).reason).toBe("no_tender_budget");
    expect(run(contractAboveTenderBudget, facts(1n, { contracts: [contract(), contract({ supplierName: "Second" })] })).reason).toBe(
      "multiple_contracts",
    );
  });

  it("UNVERIFIED rows count and are flagged; a REJECTED tender leaves the contract unlinked", () => {
    const flagged = run(contractAboveTenderBudget, facts(1n, { contracts: [contract({ amountMnt: 400_000_000n, verificationStatus: "UNVERIFIED", sourceDocumentId: "SRC-UNV" })] }));
    expect(flagged).toMatchObject({ status: "FIRED", basedOnUnverified: true, unverifiedSourceIds: ["SRC-UNV"] });
    const rejected = run(contractAboveTenderBudget, facts(400_000_000n, { tenders: [tender({ verificationStatus: "REJECTED" })] }));
    expect(rejected).toMatchObject({ status: "NOT_COMPUTABLE", reason: "no_tender_link" });
  });
});

// ------------------------------------------------------------------ rule 7

describe("contract-before-tender-opening", () => {
  const facts = (signedAt: string | null, over: Partial<ProjectFacts> = {}) =>
    project({ tenders: [tender()], contracts: [contract({ signedAt: signedAt ? d(signedAt) : null })], ...over });

  it("FIRED: signed before the tender was opened, with a note that the link or a date may be wrong", () => {
    const r = run(contractBeforeTenderOpening, facts("2026-05-03"));
    expect(r).toMatchObject({ status: "FIRED", category: "ATTENTION" });
    expect(describeSignal(r).lines).toEqual([
      "Гэрээ байгуулсан: 2026-05-03 < тендер нээсэн: 2026-05-04",
      "Гэрээг өөр тендертэй холбосон эсвэл огноог буруу оруулсан байж болно.",
    ]);
  });

  it("NOT_FIRED: signed on the opening day, or after it", () => {
    expect(run(contractBeforeTenderOpening, facts("2026-05-04")).status).toBe("NOT_FIRED");
    expect(run(contractBeforeTenderOpening, facts("2026-06-01")).status).toBe("NOT_FIRED");
  });

  it("NOT_COMPUTABLE: no contract, no link, a missing date, several contracts on one tender", () => {
    expect(run(contractBeforeTenderOpening, project({ tenders: [tender()] })).reason).toBe("no_contract");
    expect(run(contractBeforeTenderOpening, facts(null)).reason).toBe("no_signed_date");
    expect(run(contractBeforeTenderOpening, facts("2026-05-03", { tenders: [tender({ openedAt: null })] })).reason).toBe("no_opening_date");
    expect(run(contractBeforeTenderOpening, facts("2026-05-03", { contracts: [contract({ tenderId: null })] })).reason).toBe("no_tender_link");
    expect(run(contractBeforeTenderOpening, facts("2026-05-03", { contracts: [contract(), contract({ supplierName: "Second" })] })).reason).toBe(
      "multiple_contracts",
    );
  });

  it("UNVERIFIED rows count and are flagged; REJECTED contracts are ignored", () => {
    const flagged = run(contractBeforeTenderOpening, facts(null, { contracts: [contract({ signedAt: d("2026-05-03"), verificationStatus: "UNVERIFIED", sourceDocumentId: "SRC-UNV" })] }));
    expect(flagged).toMatchObject({ status: "FIRED", basedOnUnverified: true, unverifiedSourceIds: ["SRC-UNV"] });
    const rejected = run(contractBeforeTenderOpening, facts(null, { contracts: [contract({ signedAt: d("2026-05-03"), verificationStatus: "REJECTED" })] }));
    expect(rejected).toMatchObject({ status: "NOT_COMPUTABLE", reason: "no_contract" });
  });
});

// ------------------------------------------------------------------ rule 8

describe("winner-not-lowest-bid", () => {
  const priced = (name: string, priceMnt: bigint | null, evaluationStatus: BidFact["evaluationStatus"] = "VALID", isWinner = false): BidFact => ({
    supplierName: name,
    priceMnt,
    evaluationStatus,
    isWinner,
    sourceDocumentId: "SRC-BIDS",
  });
  const facts = (bids: BidFact[], over: Partial<TenderFact> = {}) => project({ tenders: [tender({ bids, ...over })] });

  it("FIRED: a VALID bid is priced below the winner, with a note that price is not always the criterion", () => {
    const r = run(winnerNotLowestBid, facts([priced("Winner", 300n, "VALID", true), priced("Cheaper", 250n)]));
    expect(r).toMatchObject({ status: "FIRED", category: "ATTENTION" });
    expect(r.inputs).toMatchObject({ tenders: [{ winnerPriceMnt: "300", lowestValidName: "Cheaper", lowestValidPriceMnt: "250" }] });
    expect(describeSignal(r).lines).toEqual([
      "Шалгарсан: Winner 300 ₮ > хамгийн бага хүчинтэй санал: Cheaper 250 ₮",
      "Хамгийн бага үнэ үргэлж шалгаруулах шалгуур биш.",
    ]);
  });

  it("NOT_FIRED: the winner is the lowest VALID bid, ties included; cheaper ELIMINATED or UNKNOWN bids do not count", () => {
    expect(run(winnerNotLowestBid, facts([priced("Winner", 250n, "VALID", true), priced("Other", 300n)])).status).toBe("NOT_FIRED");
    expect(run(winnerNotLowestBid, facts([priced("Winner", 250n, "VALID", true), priced("Tie", 250n)])).status).toBe("NOT_FIRED");
    const cheaperOut = facts([priced("Winner", 300n, "VALID", true), priced("Out", 100n, "ELIMINATED"), priced("Unknown", 100n, "UNKNOWN")]);
    expect(run(winnerNotLowestBid, cheaperOut).status).toBe("NOT_FIRED");
  });

  it("NOT_COMPUTABLE: no tender, incomplete bid list, no winner, several winners, a missing price", () => {
    expect(run(winnerNotLowestBid, project()).reason).toBe("no_tender");
    const two = [priced("Winner", 300n, "VALID", true), priced("Cheaper", 250n)];
    expect(run(winnerNotLowestBid, facts(two, { bidListStatus: "PARTIAL" })).reason).toBe("bid_list_not_complete");
    expect(run(winnerNotLowestBid, facts([priced("A", 300n), priced("B", 250n)])).reason).toBe("no_winner");
    expect(run(winnerNotLowestBid, facts([priced("A", 300n, "VALID", true), priced("B", 250n, "VALID", true)])).reason).toBe("multiple_winners");
    expect(run(winnerNotLowestBid, facts([priced("Winner", null, "VALID", true), priced("B", 250n)])).reason).toBe("bid_price_missing");
    // A VALID bid without a price could be the lowest.
    expect(run(winnerNotLowestBid, facts([priced("Winner", 300n, "VALID", true), priced("B", null)])).reason).toBe("bid_price_missing");
  });

  it("UNVERIFIED tenders count and are flagged; REJECTED ones are ignored", () => {
    const bids = [priced("Winner", 300n, "VALID", true), priced("Cheaper", 250n)];
    const flagged = run(winnerNotLowestBid, facts(bids, { verificationStatus: "UNVERIFIED", sourceDocumentId: "SRC-UNV" }));
    expect(flagged).toMatchObject({ status: "FIRED", basedOnUnverified: true, unverifiedSourceIds: ["SRC-UNV"] });
    expect(run(winnerNotLowestBid, facts(bids, { verificationStatus: "REJECTED" })).reason).toBe("no_tender");
  });
});

// ------------------------------------------------------------------ engine

describe("signal engine", () => {
  it("uses one config for thresholds", () => {
    expect(SIGNAL_CONFIG).toEqual({
      progressStaleDays: 90,
      nearBudgetPercent: 98,
      minBiddingDays: 7,
      repeatWinnerMinProjects: 2,
      repeatWinnerSharePercent: 10,
      repeatWinnerMinContracts: 10,
    });
  });

  it("returns one result per rule, in order, using asOfDate (not the clock)", () => {
    const facts = project({ contracts: [contract({ endDate: d("2026-10-31") })] });
    expect(evaluateProject(facts, AS_OF).map((r) => r.ruleId)).toEqual(RULES.map((r) => r.id));
    expect(run(possiblyOverdue, facts, d("2026-10-01")).status).toBe("NOT_FIRED");
    expect(run(possiblyOverdue, facts, d("2026-11-01")).status).toBe("FIRED");
  });

  it("only flags decided results, and every flag carries a source to link", () => {
    const U = { verificationStatus: "UNVERIFIED" as const };
    const cases: ProjectFacts[] = [
      project({ budgetLines: [budgetLine(U)], tenders: [tender(U)], contracts: [contract(U)], progressReports: [report("2026-10-31", U)] }),
      project({ budgetLines: [budgetLine(U)], contracts: [contract({ ...U, startDate: null, endDate: null })] }),
      project({ tenders: [tender({ ...U, bidListStatus: "UNKNOWN" })], contracts: [contract({ ...U, endDate: d("2025-01-01") })] }),
    ];
    for (const facts of cases) {
      for (const r of evaluateProject(facts, AS_OF)) {
        if (r.status === "NOT_COMPUTABLE") expect(r.basedOnUnverified).toBe(false);
        if (r.basedOnUnverified) expect(r.unverifiedSourceIds.length).toBeGreaterThan(0);
        else expect(r.unverifiedSourceIds).toEqual([]);
      }
    }
  });

  it("computes every sample project's signals from the imported dataset", async () => {
    const result = validateDataset(await sampleRaw());
    if (!result.ok) throw new Error("sample is invalid");
    const table = computeSignals(result.dataset, AS_OF).map(
      (r) => `${r.projectId} ${r.ruleId} ${r.status}${r.reason ? ` (${r.reason})` : ""}${r.basedOnUnverified ? ` unverified:${r.unverifiedSourceIds.join(",")}` : ""}`,
    );
    expect(table).toEqual([
      "SAMPLE-P001 tender-unverified NOT_FIRED",
      "SAMPLE-P001 progress-stale NOT_FIRED",
      "SAMPLE-P001 weak-competition-near-budget FIRED",
      "SAMPLE-P001 possibly-overdue NOT_FIRED",
      "SAMPLE-P001 short-bidding-window NOT_FIRED",
      "SAMPLE-P001 contract-above-tender-budget NOT_FIRED",
      "SAMPLE-P001 contract-before-tender-opening NOT_FIRED",
      "SAMPLE-P001 winner-not-lowest-bid NOT_FIRED",
      "SAMPLE-P002 tender-unverified FIRED",
      "SAMPLE-P002 progress-stale NOT_COMPUTABLE (no_contract)",
      "SAMPLE-P002 weak-competition-near-budget NOT_COMPUTABLE (no_tender)",
      "SAMPLE-P002 possibly-overdue NOT_COMPUTABLE (no_contract)",
      "SAMPLE-P002 short-bidding-window NOT_COMPUTABLE (no_tender)",
      "SAMPLE-P002 contract-above-tender-budget NOT_COMPUTABLE (no_contract)",
      "SAMPLE-P002 contract-before-tender-opening NOT_COMPUTABLE (no_contract)",
      "SAMPLE-P002 winner-not-lowest-bid NOT_COMPUTABLE (no_tender)",
      "SAMPLE-P003 tender-unverified FIRED",
      // The latest report (2026-10-31, UNVERIFIED) is recent; without it the
      // latest would be 2026-07-12 and the rule would fire. The REJECTED
      // report of the same date is ignored.
      "SAMPLE-P003 progress-stale NOT_FIRED unverified:SAMPLE-SRC-015",
      "SAMPLE-P003 weak-competition-near-budget NOT_COMPUTABLE (bid_list_not_complete)",
      "SAMPLE-P003 possibly-overdue FIRED",
      // The only tender is UNVERIFIED: without it these three could not be computed.
      "SAMPLE-P003 short-bidding-window NOT_FIRED unverified:SAMPLE-SRC-010",
      "SAMPLE-P003 contract-above-tender-budget NOT_FIRED unverified:SAMPLE-SRC-010",
      "SAMPLE-P003 contract-before-tender-opening NOT_FIRED unverified:SAMPLE-SRC-010",
      "SAMPLE-P003 winner-not-lowest-bid NOT_COMPUTABLE (bid_list_not_complete)",
    ]);
  });
});
