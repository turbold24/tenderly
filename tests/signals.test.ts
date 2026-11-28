import { describe, expect, it } from "vitest";
import { parseIsoDate } from "@/lib/dates";
import { validateDataset } from "@/lib/import/validate";
import { SIGNAL_CONFIG } from "@/lib/signals/config";
import { buildCorpus, computeSignals, evaluateProject } from "@/lib/signals/engine";
import { POSSIBLY_OVERDUE_TEXT, describeSignal } from "@/lib/signals/messages";
import {
  RULES,
  awardNoticeLate,
  contractDuringComplaint,
  contractAboveTenderBudget,
  contractBeforeTenderOpening,
  contractSoonAfterNotice,
  fundingAboveContract,
  longEvaluation,
  shortEvaluation,
  supplierBlacklisted,
  supplierCategoryShare,
  supplierRepeatInCategory,
  tenderComplaint,
  awardNoticeNotFound,
  cancellationReasonNotFound,
  lateOpening,
  contractExtendedRepeatedly,
  contractSupplierChanged,
  deadlineExtendedRepeatedly,
  evaluationUnextendedOverLimit,
  fullYearsBetween,
  lateDocumentAmendment,
  retenderAfterValidBids,
  youngSupplier,
  possiblyOverdue,
  progressStale,
  shortBiddingWindow,
  workingDaysBetween,
  tenderUnverified,
  weakCompetitionNearBudget,
  winnerNotLowestBid,
  awardWithoutContract,
  bidPricesClustered,
  budgetWithoutTender,
  contractNearTenderBudget,
  handoverNotFound,
} from "@/lib/signals/rules";
import type {
  BidFact,
  BlacklistFact,
  BudgetLineFact,
  ComplaintFact,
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
  const supplierName = `Company ${evaluationStatus}`;
  return {
    supplierName,
    supplierKey: `n:${supplierName.toLowerCase()}`,
    supplierSimilarKey: supplierName.toLowerCase(),
    priceMnt: 298_000_000n,
    evaluationStatus,
    isWinner,
    sourceDocumentId: "SRC-BIDS",
  };
}

function tender(over: Partial<TenderFact> = {}): TenderFact {
  return {
    id: "T-1",
    procuringEntity: "ЖИШЭЭ захиалагч",
    category: "ажил",
    budgetAmountMnt: 300_000_000n,
    bidListStatus: "COMPLETE",
    reportedBidderCount: 3,
    method: "Нээлттэй тендер шалгаруулалтын арга",
    publishedAt: d("2026-04-01"),
    openedAt: d("2026-05-04"),
    awardedAt: null,
    awardNoticePublishedAt: null,
    complaintSearchStatus: "NOT_SEARCHED",
    status: "AWARDED",
    deadlineExtensionCount: null,
    documentsAmendedAt: null,
    evaluationExtended: null,
    awardNoticeSearchStatus: "NOT_SEARCHED",
    retenderOfId: null,
    bidDeadlineAt: null,
    openedMinutes: null,
    cancellationReasonSearchStatus: "NOT_SEARCHED",
    sourceDocumentId: "SRC-TENDER",
    verificationStatus: "VERIFIED",
    bids: [bid("VALID", true), bid("ELIMINATED"), bid("ELIMINATED")],
    complaints: [],
    ...over,
  };
}

function contract(over: Partial<ContractFact> = {}): ContractFact {
  return {
    tenderId: "T-1",
    supplierName: "Company VALID",
    supplierKey: "n:company valid",
    supplierRegister: null,
    registerByName: false,
    amountMnt: 298_000_000n,
    signedAt: d("2026-06-01"),
    startDate: d("2026-07-01"),
    endDate: d("2026-12-31"),
    extendedEndDate: null,
    extensionCount: null,
    supplierChanged: null,
    supplierFoundedAt: null,
    handedOverAt: null,
    handoverSearchStatus: "NOT_SEARCHED",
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
    paidAmountMnt: null,
    yearBudgetAmountMnt: null,
    sourceDocumentId: `SRC-REPORT-${date}`,
    sourcePage: null,
    verificationStatus: "VERIFIED",
    ...over,
  };
}

function project(over: Partial<ProjectFacts> = {}): ProjectFacts {
  return {
    projectId: "P-1",
    fiscalYear: 2026,
    budgetLines: [],
    tenders: [],
    contracts: [],
    progressReports: [],
    search: { tender: "SEARCHED_NOT_FOUND", contract: "SEARCHED_NOT_FOUND", progress: "SEARCHED_NOT_FOUND" },
    ...over,
  };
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

  it("counts Monday-to-Friday dates after the publication, up to and including the opening", () => {
    // 2026-04-01 is a Wednesday.
    expect(workingDaysBetween(d("2026-04-01"), d("2026-04-01"))).toBe(0);
    expect(workingDaysBetween(d("2026-04-01"), d("2026-04-03"))).toBe(2);
    expect(workingDaysBetween(d("2026-04-01"), d("2026-04-05"))).toBe(2); // Sat, Sun add nothing
    expect(workingDaysBetween(d("2026-04-01"), d("2026-04-22"))).toBe(15); // 21 calendar days
  });

  it("FIRED: fewer working days than the method's minimum", () => {
    const r = run(shortBiddingWindow, window("2026-04-01", "2026-04-20"));
    expect(r).toMatchObject({ status: "FIRED", category: "ATTENTION", basedOnUnverified: false });
    expect(r.inputs).toMatchObject({ tenders: [{ days: 19, workingDays: 13, minWorkingDays: 14 }] });
    expect(describeSignal(r).lines).toEqual([
      "2026-04-01 → 2026-04-20: ажлын 13 өдөр < ажлын 14 өдөр (Нээлттэй тендер шалгаруулалтын арга)",
    ]);
  });

  it("NOT_FIRED: exactly the minimum, or more", () => {
    expect(run(shortBiddingWindow, window("2026-04-01", "2026-04-21")).status).toBe("NOT_FIRED"); // 14 working days
    expect(run(shortBiddingWindow, window("2026-04-01", "2026-04-22")).status).toBe("NOT_FIRED"); // the usual 15
    expect(run(shortBiddingWindow, window("2026-04-01", "2026-05-04")).status).toBe("NOT_FIRED");
    expect(run(shortBiddingWindow, window("2026-04-01", "2026-04-20")).status).toBe("FIRED"); // 13 < 14
  });

  it("each method has its own minimum, matched without regard to case and spacing", () => {
    const comparison = { method: "Харьцуулалтын  АРГА" };
    expect(run(shortBiddingWindow, window("2026-04-01", "2026-04-08", comparison)).status).toBe("NOT_FIRED"); // 5 working days
    expect(run(shortBiddingWindow, window("2026-04-01", "2026-04-07", comparison)).status).toBe("FIRED"); // 4
    const earlierLaw = { method: "Нээлттэй тендер шалгаруулалтын журам" };
    expect(run(shortBiddingWindow, window("2026-04-01", "2026-04-22", earlierLaw)).status).toBe("FIRED"); // 15 < 21
    expect(run(shortBiddingWindow, window("2026-04-01", "2026-05-01", earlierLaw)).status).toBe("NOT_FIRED"); // 22
  });

  it("NOT_COMPUTABLE: no tender, a missing date, an opening before the publication, no method, or a method without a minimum", () => {
    expect(run(shortBiddingWindow, project())).toMatchObject({ status: "NOT_COMPUTABLE", reason: "no_tender" });
    expect(run(shortBiddingWindow, window(null, "2026-04-08")).reason).toBe("no_tender_dates");
    expect(run(shortBiddingWindow, window("2026-04-01", null)).reason).toBe("no_tender_dates");
    expect(run(shortBiddingWindow, window("2026-04-08", "2026-04-01")).reason).toBe("tender_dates_inconsistent");
    expect(run(shortBiddingWindow, window("2026-04-01", "2026-04-03", { method: null })).reason).toBe("no_tender_method");
    const exceptional = run(shortBiddingWindow, window("2026-04-01", "2026-04-03", { method: "Тендер шалгаруулалтын онцгой журам" }));
    expect(exceptional).toMatchObject({ status: "NOT_COMPUTABLE", reason: "no_method_minimum" });
    expect(describeSignal(exceptional).reason).toBe("Энэ худалдан авах аргад доод хугацаа тогтоогоогүй тул тооцоогүй.");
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

// ------------------------------------------------------------------ engine

describe("signal engine", () => {
  it("uses one config for thresholds", () => {
    expect(SIGNAL_CONFIG).toEqual({
      progressStaleDays: 90,
      nearBudgetPercent: 98,
      minBiddingWorkingDays: {
        "Нээлттэй тендер шалгаруулалтын арга": 14,
        "Нээлттэй тендер шалгаруулалтын журам": 20,
        "Харьцуулалтын арга": 5,
      },
      repeatWinnerMinProjects: 2,
      repeatWinnerSharePercent: 10,
      repeatWinnerMinContracts: 10,
      longBiddingWindow: { high: 2, medium: 1.5, minSameMethod: 5 },
      yearEndMonths: { high: [12], medium: [11] },
      closedMethods: { high: ["шууд гэрээ", "хязгаарлагдмал"], medium: ["харьцуулалт"] },
      bidderCount: { high: 1, medium: 2 },
      eliminatedSharePercent: { high: 75, medium: 50, minBidders: 3 },
      bidSpreadPercent: { high: 1, medium: 2, minBids: 2 },
      contractJump: { high: 5, medium: 3 },
      contractToBudgetPercent: { high: 98, medium: 95 },
      tenderDelayMonths: { high: 6, medium: 3 },
      contractDelayDays: { high: 60, medium: 30 },
      handoverDelayDays: { high: 90, medium: 30 },
      maxEvaluationWorkingDays: 30,
      shortEvaluation: { high: 1, medium: 2, minBidders: 3 },
      minDaysNoticeToContract: 6,
      maxDaysAwardToNotice: 5,
      categorySharePercent: { high: 50, medium: 30 },
      repeatInCategory: { high: 3, medium: 2 },
      categoryMinContracts: 10,
      complaintCount: { high: 2, medium: 1 },
      lateAmendmentWorkingDays: { high: 3, medium: 5 },
      deadlineExtensions: { high: 3, medium: 2 },
      maxEvaluationWorkingDaysUnextended: 15,
      youngSupplierYears: { high: 1, medium: 3 },
      contractExtensions: { high: 3, medium: 2 },
      maxMinutesDeadlineToOpening: 60,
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
      "SAMPLE-P001 winner-not-lowest-bid FIRED",
      "SAMPLE-P001 long-bidding-window NOT_COMPUTABLE (too_few_same_method)",
      "SAMPLE-P001 funding-before-contract NOT_FIRED",
      "SAMPLE-P001 year-end-tender NOT_FIRED",
      "SAMPLE-P001 non-open-method NOT_FIRED",
      "SAMPLE-P001 single-bidder NOT_FIRED",
      "SAMPLE-P001 most-bidders-eliminated FIRED",
      "SAMPLE-P001 bid-prices-clustered NOT_FIRED",
      "SAMPLE-P001 contract-near-tender-budget FIRED",
      "SAMPLE-P001 contract-far-above-supplier-history NOT_COMPUTABLE (no_earlier_contract)",
      "SAMPLE-P001 supplier-earlier-contract-unfinished NOT_COMPUTABLE (no_earlier_contract)",
      "SAMPLE-P001 contract-without-tender NOT_FIRED",
      "SAMPLE-P001 tender-opening-not-published NOT_FIRED",
      "SAMPLE-P001 funding-without-contract NOT_FIRED",
      "SAMPLE-P001 budget-without-tender NOT_FIRED",
      "SAMPLE-P001 long-evaluation NOT_FIRED",
      "SAMPLE-P001 short-evaluation FIRED",
      "SAMPLE-P001 contract-soon-after-notice NOT_FIRED",
      "SAMPLE-P001 award-notice-late NOT_FIRED",
      "SAMPLE-P001 supplier-category-share NOT_COMPUTABLE (too_few_in_category)",
      "SAMPLE-P001 supplier-repeat-in-category NOT_COMPUTABLE (too_few_in_category)",
      "SAMPLE-P001 funding-above-contract FIRED",
      "SAMPLE-P001 supplier-blacklisted NOT_FIRED",
      "SAMPLE-P001 contract-during-complaint NOT_FIRED",
      "SAMPLE-P001 tender-complaint NOT_FIRED",
      "SAMPLE-P001 late-document-amendment FIRED",
      "SAMPLE-P001 deadline-extended-repeatedly NOT_FIRED",
      "SAMPLE-P001 evaluation-unextended-over-limit NOT_FIRED",
      "SAMPLE-P001 award-notice-not-found NOT_FIRED",
      "SAMPLE-P001 retender-after-valid-bids NOT_COMPUTABLE (retender_unknown)",
      "SAMPLE-P001 young-supplier FIRED",
      "SAMPLE-P001 contract-supplier-changed NOT_FIRED",
      "SAMPLE-P001 contract-extended-repeatedly NOT_FIRED",
      "SAMPLE-P001 late-opening NOT_FIRED",
      "SAMPLE-P001 cancellation-reason-not-found NOT_FIRED",
      "SAMPLE-P001 award-without-contract NOT_FIRED",
      "SAMPLE-P001 handover-not-found NOT_FIRED",
      "SAMPLE-P002 tender-unverified FIRED",
      "SAMPLE-P002 progress-stale NOT_COMPUTABLE (no_contract)",
      "SAMPLE-P002 weak-competition-near-budget NOT_COMPUTABLE (no_tender)",
      "SAMPLE-P002 possibly-overdue NOT_COMPUTABLE (no_contract)",
      "SAMPLE-P002 short-bidding-window NOT_COMPUTABLE (no_tender)",
      "SAMPLE-P002 contract-above-tender-budget NOT_COMPUTABLE (no_contract)",
      "SAMPLE-P002 contract-before-tender-opening NOT_COMPUTABLE (no_contract)",
      "SAMPLE-P002 winner-not-lowest-bid NOT_COMPUTABLE (no_tender)",
      "SAMPLE-P002 long-bidding-window NOT_COMPUTABLE (no_tender)",
      "SAMPLE-P002 funding-before-contract NOT_COMPUTABLE (no_contract)",
      "SAMPLE-P002 year-end-tender NOT_COMPUTABLE (no_tender)",
      "SAMPLE-P002 non-open-method NOT_COMPUTABLE (no_tender)",
      "SAMPLE-P002 single-bidder NOT_COMPUTABLE (no_tender)",
      "SAMPLE-P002 most-bidders-eliminated NOT_COMPUTABLE (no_tender)",
      "SAMPLE-P002 bid-prices-clustered NOT_COMPUTABLE (no_tender)",
      "SAMPLE-P002 contract-near-tender-budget NOT_COMPUTABLE (no_contract)",
      "SAMPLE-P002 contract-far-above-supplier-history NOT_COMPUTABLE (no_contract)",
      "SAMPLE-P002 supplier-earlier-contract-unfinished NOT_COMPUTABLE (no_contract)",
      "SAMPLE-P002 contract-without-tender NOT_COMPUTABLE (no_contract)",
      "SAMPLE-P002 tender-opening-not-published NOT_COMPUTABLE (no_tender)",
      "SAMPLE-P002 funding-without-contract NOT_COMPUTABLE (no_progress_report)",
      "SAMPLE-P002 budget-without-tender FIRED",
      "SAMPLE-P002 long-evaluation NOT_COMPUTABLE (no_tender)",
      "SAMPLE-P002 short-evaluation NOT_COMPUTABLE (no_tender)",
      "SAMPLE-P002 contract-soon-after-notice NOT_COMPUTABLE (no_contract)",
      "SAMPLE-P002 award-notice-late NOT_COMPUTABLE (no_tender)",
      "SAMPLE-P002 supplier-category-share NOT_COMPUTABLE (no_contract)",
      "SAMPLE-P002 supplier-repeat-in-category NOT_COMPUTABLE (no_contract)",
      "SAMPLE-P002 funding-above-contract NOT_COMPUTABLE (no_contract)",
      "SAMPLE-P002 supplier-blacklisted NOT_COMPUTABLE (no_contract)",
      "SAMPLE-P002 contract-during-complaint NOT_COMPUTABLE (no_contract)",
      "SAMPLE-P002 tender-complaint NOT_COMPUTABLE (no_tender)",
      "SAMPLE-P002 late-document-amendment NOT_COMPUTABLE (no_tender)",
      "SAMPLE-P002 deadline-extended-repeatedly NOT_COMPUTABLE (no_tender)",
      "SAMPLE-P002 evaluation-unextended-over-limit NOT_COMPUTABLE (no_tender)",
      "SAMPLE-P002 award-notice-not-found NOT_COMPUTABLE (no_tender)",
      "SAMPLE-P002 retender-after-valid-bids NOT_COMPUTABLE (no_tender)",
      "SAMPLE-P002 young-supplier NOT_COMPUTABLE (no_contract)",
      "SAMPLE-P002 contract-supplier-changed NOT_COMPUTABLE (no_contract)",
      "SAMPLE-P002 contract-extended-repeatedly NOT_COMPUTABLE (no_contract)",
      "SAMPLE-P002 late-opening NOT_COMPUTABLE (no_tender)",
      "SAMPLE-P002 cancellation-reason-not-found NOT_COMPUTABLE (no_tender)",
      "SAMPLE-P002 award-without-contract NOT_COMPUTABLE (no_tender)",
      "SAMPLE-P002 handover-not-found NOT_COMPUTABLE (no_contract)",
      "SAMPLE-P003 tender-unverified FIRED",
      "SAMPLE-P003 progress-stale NOT_FIRED unverified:SAMPLE-SRC-015",
      "SAMPLE-P003 weak-competition-near-budget NOT_COMPUTABLE (bid_list_not_complete)",
      "SAMPLE-P003 possibly-overdue FIRED",
      "SAMPLE-P003 short-bidding-window NOT_FIRED unverified:SAMPLE-SRC-010",
      "SAMPLE-P003 contract-above-tender-budget NOT_FIRED unverified:SAMPLE-SRC-010",
      "SAMPLE-P003 contract-before-tender-opening NOT_FIRED unverified:SAMPLE-SRC-010",
      "SAMPLE-P003 winner-not-lowest-bid NOT_COMPUTABLE (bid_list_not_complete)",
      "SAMPLE-P003 long-bidding-window NOT_COMPUTABLE (too_few_same_method)",
      "SAMPLE-P003 funding-before-contract NOT_FIRED",
      "SAMPLE-P003 year-end-tender NOT_FIRED unverified:SAMPLE-SRC-010",
      "SAMPLE-P003 non-open-method NOT_FIRED unverified:SAMPLE-SRC-010",
      "SAMPLE-P003 single-bidder NOT_FIRED unverified:SAMPLE-SRC-010",
      "SAMPLE-P003 most-bidders-eliminated NOT_COMPUTABLE (bid_list_not_complete)",
      "SAMPLE-P003 bid-prices-clustered FIRED unverified:SAMPLE-SRC-010",
      "SAMPLE-P003 contract-near-tender-budget FIRED unverified:SAMPLE-SRC-010",
      "SAMPLE-P003 contract-far-above-supplier-history NOT_COMPUTABLE (no_earlier_contract)",
      "SAMPLE-P003 supplier-earlier-contract-unfinished NOT_COMPUTABLE (no_earlier_contract)",
      "SAMPLE-P003 contract-without-tender NOT_FIRED unverified:SAMPLE-SRC-010",
      "SAMPLE-P003 tender-opening-not-published NOT_FIRED unverified:SAMPLE-SRC-010",
      "SAMPLE-P003 funding-without-contract NOT_FIRED",
      "SAMPLE-P003 budget-without-tender NOT_FIRED unverified:SAMPLE-SRC-010",
      "SAMPLE-P003 long-evaluation NOT_FIRED unverified:SAMPLE-SRC-010",
      "SAMPLE-P003 short-evaluation NOT_FIRED unverified:SAMPLE-SRC-010",
      "SAMPLE-P003 contract-soon-after-notice FIRED unverified:SAMPLE-SRC-010",
      "SAMPLE-P003 award-notice-late FIRED unverified:SAMPLE-SRC-010",
      "SAMPLE-P003 supplier-category-share NOT_COMPUTABLE (too_few_in_category)",
      "SAMPLE-P003 supplier-repeat-in-category NOT_COMPUTABLE (too_few_in_category)",
      "SAMPLE-P003 funding-above-contract NOT_COMPUTABLE (no_paid_amount)",
      "SAMPLE-P003 supplier-blacklisted FIRED",
      "SAMPLE-P003 contract-during-complaint FIRED unverified:SAMPLE-SRC-010",
      "SAMPLE-P003 tender-complaint FIRED unverified:SAMPLE-SRC-010",
      "SAMPLE-P003 late-document-amendment NOT_COMPUTABLE (no_amendment_date)",
      "SAMPLE-P003 deadline-extended-repeatedly FIRED unverified:SAMPLE-SRC-010",
      "SAMPLE-P003 evaluation-unextended-over-limit NOT_FIRED unverified:SAMPLE-SRC-010",
      "SAMPLE-P003 award-notice-not-found NOT_FIRED unverified:SAMPLE-SRC-010",
      "SAMPLE-P003 retender-after-valid-bids NOT_COMPUTABLE (retender_unknown)",
      "SAMPLE-P003 young-supplier NOT_FIRED",
      "SAMPLE-P003 contract-supplier-changed NOT_FIRED",
      "SAMPLE-P003 contract-extended-repeatedly FIRED",
      "SAMPLE-P003 late-opening FIRED unverified:SAMPLE-SRC-010",
      "SAMPLE-P003 cancellation-reason-not-found NOT_FIRED unverified:SAMPLE-SRC-010",
      "SAMPLE-P003 award-without-contract NOT_FIRED",
      "SAMPLE-P003 handover-not-found NOT_COMPUTABLE (handover_not_searched)",
    ]);
  });
});

// ============================================================ rules 23-29
// The indicators the Tenders and Progress columns added in Phase 2 unlock.
// Each column may be missing from the sheet, so "blank" is the usual case
// and must give NOT_COMPUTABLE, never a guess.

/** Runs one rule over several projects with the corpus they make up. */
function runAll(rule: Rule, projects: ProjectFacts[], asOf: Date = AS_OF): SignalResult[] {
  const corpora = {
    all: buildCorpus(projects, ["VERIFIED", "UNVERIFIED"]),
    verified: buildCorpus(projects, ["VERIFIED"]),
  };
  return projects.flatMap((p) => evaluateProject(p, asOf, [rule], corpora));
}

describe("long-evaluation", () => {
  const evaluated = (openedAt: string, awardedAt: string | null) =>
    project({ tenders: [tender({ openedAt: d(openedAt), awardedAt: awardedAt ? d(awardedAt) : null })] });

  it("FIRED: more working days from the opening to the award than the law allows", () => {
    // 2026-04-01 Wed → 2026-05-21 Thu is 36 working days.
    const r = run(longEvaluation, evaluated("2026-04-01", "2026-05-21"));
    expect(r).toMatchObject({ status: "FIRED", category: "ATTENTION", indicatorScore: 1 });
    expect(r.inputs).toMatchObject({ tenders: [{ workingDays: 36, limit: 30 }] });
    expect(describeSignal(r).lines).toEqual([
      "нээсэн 2026-04-01 → шалгаруулсан 2026-05-21: ажлын 36 өдөр (дээд хязгаар 30)",
    ]);
  });

  it("NOT_FIRED: exactly the limit, or fewer", () => {
    expect(run(longEvaluation, evaluated("2026-04-01", "2026-05-13")).status).toBe("NOT_FIRED"); // exactly 30
    expect(run(longEvaluation, evaluated("2026-04-01", "2026-05-14")).status).toBe("FIRED"); // 31
    expect(run(longEvaluation, evaluated("2026-04-01", "2026-04-02")).status).toBe("NOT_FIRED");
  });

  it("NOT_COMPUTABLE: no tender, no award date, or an award before the opening", () => {
    expect(run(longEvaluation, project()).reason).toBe("no_tender");
    expect(run(longEvaluation, evaluated("2026-04-01", null)).reason).toBe("no_award_date");
    expect(run(longEvaluation, evaluated("2026-04-10", "2026-04-01")).reason).toBe("award_dates_inconsistent");
    const blind = run(longEvaluation, project({ tenders: [tender({ openedAt: null, awardedAt: d("2026-05-21") })] }));
    expect(blind.reason).toBe("no_award_date");
    expect(describeSignal(blind).reason).toBe("Тендер шалгаруулсан огноо бүртгэгдээгүй.");
  });
});

describe("short-evaluation", () => {
  const judged = (awardedAt: string, over: Partial<TenderFact> = {}) =>
    project({ tenders: [tender({ openedAt: d("2026-04-01"), awardedAt: d(awardedAt), reportedBidderCount: 4, ...over })] });

  it("FIRED: one working day scores 1, two scores 0.5", () => {
    expect(run(shortEvaluation, judged("2026-04-02"))).toMatchObject({ status: "FIRED", indicatorScore: 1 });
    expect(run(shortEvaluation, judged("2026-04-03"))).toMatchObject({ status: "FIRED", indicatorScore: 0.5 });
    expect(describeSignal(run(shortEvaluation, judged("2026-04-02"))).lines).toEqual([
      "4 оролцогчтой тендерийг ажлын 1 өдөрт шалгаруулсан",
    ]);
  });

  it("NOT_FIRED: three working days, or too few bidders to say anything", () => {
    expect(run(shortEvaluation, judged("2026-04-06")).status).toBe("NOT_FIRED");
    expect(run(shortEvaluation, judged("2026-04-02", { reportedBidderCount: 2 })).status).toBe("NOT_FIRED");
  });

  it("NOT_COMPUTABLE: no award date, or an unknown number of bidders", () => {
    expect(run(shortEvaluation, project({ tenders: [tender({ awardedAt: null })] })).reason).toBe("no_award_date");
    const unknown = judged("2026-04-02", { reportedBidderCount: null, bidListStatus: "PARTIAL" });
    expect(run(shortEvaluation, unknown).reason).toBe("bidder_count_unknown");
  });
});

describe("contract-soon-after-notice", () => {
  const signed = (noticeAt: string | null, signedAt: string | null, over: Partial<TenderFact> = {}) =>
    project({
      tenders: [tender({ awardNoticePublishedAt: noticeAt ? d(noticeAt) : null, reportedBidderCount: 3, ...over })],
      contracts: [contract({ signedAt: signedAt ? d(signedAt) : null })],
    });

  it("FIRED: signed before the standstill of six working days had run", () => {
    // 2026-06-08 Mon → 2026-06-11 Thu is 3 working days.
    const r = run(contractSoonAfterNotice, signed("2026-06-08", "2026-06-11"));
    expect(r).toMatchObject({ status: "FIRED", indicatorScore: 1 });
    expect(describeSignal(r).lines).toEqual([
      "мэдэгдэл 2026-06-08 → гэрээ 2026-06-11: ажлын 3 өдөр < 6",
    ]);
  });

  it("NOT_FIRED: six working days, or a tender the standstill does not cover", () => {
    expect(run(contractSoonAfterNotice, signed("2026-06-08", "2026-06-16")).status).toBe("NOT_FIRED"); // 6
    // 30.2 excepts a single bidder and a directly awarded contract.
    expect(run(contractSoonAfterNotice, signed("2026-06-08", "2026-06-11", { reportedBidderCount: 1 })).status).toBe("NOT_FIRED");
    const direct = signed("2026-06-08", "2026-06-11", { method: "Шууд гэрээ байгуулах арга" });
    expect(run(contractSoonAfterNotice, direct).status).toBe("NOT_FIRED");
  });

  it("NOT_COMPUTABLE: no contract, no link, no notice date, or a notice after the contract", () => {
    expect(run(contractSoonAfterNotice, project()).reason).toBe("no_contract");
    expect(run(contractSoonAfterNotice, signed(null, "2026-06-11")).reason).toBe("no_notice_date");
    expect(run(contractSoonAfterNotice, signed("2026-06-18", "2026-06-11")).reason).toBe("notice_after_contract");
    const unlinked = project({ tenders: [tender()], contracts: [contract({ tenderId: null })] });
    expect(run(contractSoonAfterNotice, unlinked).reason).toBe("no_tender_link");
  });
});

describe("award-notice-late", () => {
  const notified = (awardedAt: string | null, noticeAt: string | null) =>
    project({
      tenders: [
        tender({ awardedAt: awardedAt ? d(awardedAt) : null, awardNoticePublishedAt: noticeAt ? d(noticeAt) : null }),
      ],
    });

  it("FIRED, and never above 0.5: the stronger condition needs data we do not have", () => {
    // 2026-06-01 Mon → 2026-06-09 Tue is 6 working days.
    const r = run(awardNoticeLate, notified("2026-06-01", "2026-06-09"));
    expect(r).toMatchObject({ status: "FIRED", category: "DATA_GAP", indicatorScore: 0.5 });
    expect(describeSignal(r).lines).toEqual([
      "шалгаруулсан 2026-06-01 → мэдэгдэл 2026-06-09: ажлын 6 өдөр (хязгаар 5)",
    ]);
  });

  it("NOT_FIRED: published within five working days", () => {
    expect(run(awardNoticeLate, notified("2026-06-01", "2026-06-08")).status).toBe("NOT_FIRED"); // 5
    expect(run(awardNoticeLate, notified("2026-06-01", "2026-06-01")).status).toBe("NOT_FIRED");
  });

  it("NOT_COMPUTABLE: a blank date means not known, never not published", () => {
    expect(run(awardNoticeLate, notified("2026-06-01", null)).reason).toBe("no_notice_date");
    expect(run(awardNoticeLate, notified(null, "2026-06-09")).reason).toBe("no_notice_date");
    expect(run(awardNoticeLate, notified("2026-06-09", "2026-06-01")).reason).toBe("notice_before_award");
  });
});

describe("supplier-category-share", () => {
  /**
   * Projects of one category and year, each one contract of `amounts[i]`,
   * padded to `size` with contracts of nothing by other suppliers: the rule
   * needs ten contracts in the category, and a zero amount leaves the shares
   * as the test wrote them.
   */
  const market = (amounts: [string, bigint][], category: string | null = "замын ажил", size = 10) =>
    [...amounts, ...Array.from({ length: Math.max(0, size - amounts.length) }, (_, i): [string, bigint] => [`Z${i}`, 0n])].map(
      ([supplier, amountMnt], i) =>
        project({
          projectId: `P-${i}`,
          tenders: [tender({ id: `T-${i}`, category })],
          contracts: [contract({ tenderId: `T-${i}`, supplierName: supplier, supplierKey: `n:${supplier}`, amountMnt })],
        }),
    );

  it("FIRED: half the category's spend scores 1, a third scores 0.5", () => {
    const big = runAll(supplierCategoryShare, market([["A", 600n], ["B", 200n], ["C", 200n]]));
    expect(big[0]).toMatchObject({ status: "FIRED", indicatorScore: 1 });
    expect(big[0]!.inputs).toMatchObject({ contracts: [{ sharePercent: 60, categoryContractCount: 10 }] });
    expect(describeSignal(big[0]!).lines[0]).toContain("= 60%");

    const middling = runAll(supplierCategoryShare, market([["A", 350n], ["B", 350n], ["C", 300n]]));
    expect(middling[0]).toMatchObject({ status: "FIRED", indicatorScore: 0.5 });
  });

  it("NOT_FIRED: below the lower threshold", () => {
    const even = runAll(supplierCategoryShare, market([["A", 100n], ["B", 100n], ["C", 100n], ["D", 100n]]));
    expect(even[0]).toMatchObject({ status: "NOT_FIRED", indicatorScore: 0 });
  });

  it("NOT_COMPUTABLE: no category, or too few contracts for a share to mean anything", () => {
    const uncategorised = runAll(supplierCategoryShare, market([["A", 600n], ["B", 200n], ["C", 200n]], null));
    expect(uncategorised[0]!.reason).toBe("no_category");
    const thin = runAll(supplierCategoryShare, market([["A", 600n], ["B", 200n], ["C", 200n]], "замын ажил", 9));
    expect(thin[0]!.reason).toBe("too_few_in_category");
    expect(describeSignal(thin[0]!).reason).toBe("Энэ ангилалд бүртгэгдсэн гэрээ цөөн тул эзлэх хувийг тооцоогүй.");
  });

  it("counts only the same category and year", () => {
    const projects = [
      ...market([["A", 600n], ["B", 200n], ["C", 200n]]),
      // Another year: same supplier, same category, outside the group.
      project({
        projectId: "P-OTHER",
        fiscalYear: 2025,
        tenders: [tender({ id: "T-OTHER", category: "замын ажил" })],
        contracts: [contract({ tenderId: "T-OTHER", supplierName: "A", supplierKey: "n:A", amountMnt: 9_000n })],
      }),
    ];
    expect(runAll(supplierCategoryShare, projects)[0]!.inputs).toMatchObject({
      contracts: [{ sharePercent: 60, categoryContractCount: 10 }],
    });
  });
});

describe("supplier-repeat-in-category", () => {
  /** Other suppliers' contracts in the category, so it reaches the ten the rule needs. */
  const others = (count: number) =>
    Array.from({ length: count }, (_, i) =>
      project({
        projectId: `P-Z${i}`,
        tenders: [tender({ id: `T-Z${i}`, category: "замын ажил", procuringEntity: "Захиалагч A" })],
        contracts: [contract({ tenderId: `T-Z${i}`, supplierName: `Z${i}`, supplierKey: `n:Z${i}` })],
      }),
    );
  const awards = (count: number, buyer = "Захиалагч A", padding = 10) => [
    ...Array.from({ length: count }, (_, i) =>
      project({
        projectId: `P-${i}`,
        tenders: [tender({ id: `T-${i}`, category: "замын ажил", procuringEntity: buyer })],
        contracts: [contract({ tenderId: `T-${i}`, supplierName: "A", supplierKey: "n:A" })],
      }),
    ),
    ...others(padding),
  ];

  it("FIRED: three contracts in a year score 1, two score 0.5", () => {
    expect(runAll(supplierRepeatInCategory, awards(3))[0]).toMatchObject({ status: "FIRED", indicatorScore: 1 });
    expect(runAll(supplierRepeatInCategory, awards(2))[0]).toMatchObject({ status: "FIRED", indicatorScore: 0.5 });
    expect(describeSignal(runAll(supplierRepeatInCategory, awards(3))[0]!).lines).toEqual([
      "Захиалагч A захиалагчаас «замын ажил» ангилалд 2026 онд 3 гэрээ",
    ]);
  });

  it("NOT_FIRED: one contract, or the same supplier under a different buyer", () => {
    expect(runAll(supplierRepeatInCategory, awards(1))[0]!.status).toBe("NOT_FIRED");
    const split = [...awards(1, "Захиалагч A"), ...awards(1, "Захиалагч B", 0).map((p) => ({ ...p, projectId: "P-B" }))];
    expect(runAll(supplierRepeatInCategory, awards(3, "Захиалагч A", 0))[0]!.reason).toBe("too_few_in_category");
    expect(runAll(supplierRepeatInCategory, split)[0]!.status).toBe("NOT_FIRED");
  });

  it("NOT_COMPUTABLE: no contract, or a tender with no category", () => {
    expect(run(supplierRepeatInCategory, project()).reason).toBe("no_contract");
    const uncategorised = project({ tenders: [tender({ category: null })], contracts: [contract()] });
    expect(run(supplierRepeatInCategory, uncategorised).reason).toBe("no_category");
  });
});

describe("funding-above-contract", () => {
  const paid = (reports: [string, bigint | null][]) =>
    project({
      contracts: [contract({ amountMnt: 1_000n })],
      progressReports: reports.map(([date, amount]) =>
        report(date, { paidAmountMnt: amount, yearBudgetAmountMnt: amount === null ? null : 2_000n }),
      ),
    });

  it("FIRED: more paid than the contracts are worth", () => {
    const r = run(fundingAboveContract, paid([["2026-06-30", 400n], ["2026-10-31", 1_200n]]));
    expect(r).toMatchObject({ status: "FIRED", indicatorScore: 1 });
    // Only the later report of 2026 counts: its figure already contains the earlier one.
    expect(r.inputs).toMatchObject({ paidTotalMnt: "1200", contractTotalMnt: "1000" });
  });

  it("adds the years, never two reports of one year", () => {
    const across = run(fundingAboveContract, paid([["2025-12-31", 600n], ["2026-06-30", 300n], ["2026-10-31", 500n]]));
    expect(across.inputs).toMatchObject({ paidTotalMnt: "1100" });
    expect(across.status).toBe("FIRED");
  });

  it("NOT_FIRED: paid the same or less", () => {
    expect(run(fundingAboveContract, paid([["2026-10-31", 1_000n]])).status).toBe("NOT_FIRED");
    expect(run(fundingAboveContract, paid([["2026-10-31", 10n]])).status).toBe("NOT_FIRED");
  });

  it("NOT_COMPUTABLE: no contract, no report, or a year whose latest report has no amount", () => {
    expect(run(fundingAboveContract, project()).reason).toBe("no_contract");
    expect(run(fundingAboveContract, project({ contracts: [contract()] })).reason).toBe("no_progress_report");
    const blank = run(fundingAboveContract, paid([["2026-06-30", 400n], ["2026-10-31", null]]));
    expect(blank.reason).toBe("no_paid_amount");
    expect(describeSignal(blank).reason).toBe(
      "Олгогдсон мөнгөн дүн бүртгэгдээгүй тул нийт санхүүжилтийг тооцох боломжгүй.",
    );
  });
});

// ============================================================ rules 30-32
// The Complaints and Blacklist tabs. Both tabs may be missing, and two of
// these indicators are "Чухал дохио", so every path that could accuse a
// real company on thin evidence must come out NOT_COMPUTABLE instead.

function complaint(filedAt: string, resolvedAt: string | null, over: Partial<ComplaintFact> = {}): ComplaintFact {
  return {
    filedAt: d(filedAt),
    resolvedAt: resolvedAt ? d(resolvedAt) : null,
    outcome: resolvedAt ? "DISMISSED" : "UNKNOWN",
    sourceDocumentId: "SRC-COMPLAINT",
    sourcePage: null,
    ...over,
  };
}

function barred(over: Partial<BlacklistFact> = {}): BlacklistFact {
  return {
    supplierRegister: "1234567",
    supplierName: "Company VALID",
    startsAt: d("2026-01-01"),
    endsAt: d("2029-01-01"),
    reason: null,
    sourceDocumentId: "SRC-BLACKLIST",
    sourcePage: null,
    ...over,
  };
}

/** Runs a rule with a blacklist in the corpus. */
function runListed(rule: Rule, facts: ProjectFacts, list: BlacklistFact[]): SignalResult {
  const corpora = {
    all: buildCorpus([facts], ["VERIFIED", "UNVERIFIED"], list),
    verified: buildCorpus([facts], ["VERIFIED"], list),
  };
  return evaluateProject(facts, AS_OF, [rule], corpora)[0]!;
}

describe("supplier-blacklisted", () => {
  const held = (over: Partial<ContractFact> = {}) =>
    project({ contracts: [contract({ supplierRegister: "1234567", signedAt: d("2026-06-01"), ...over })] });

  it("FIRED: the register was on the list on the day the contract was signed", () => {
    const r = runListed(supplierBlacklisted, held(), [barred()]);
    expect(r).toMatchObject({ status: "FIRED", indicatorScore: 1 });
    expect(r.indicator).toMatchObject({ code: "D1.1", critical: true, weight: 3 });
    expect(describeSignal(r).lines).toEqual(["хар жагсаалтад 2026-01-01 - 2029-01-01, гэрээ 2026-06-01"]);
  });

  it("says so when the register itself was only matched by name", () => {
    const r = runListed(supplierBlacklisted, held({ registerByName: true }), [barred()]);
    expect(describeSignal(r).lines[0]).toContain("улсын бүртгэлээс компанийн нэрээр тулгасан");
  });

  it("NOT_FIRED: on the list, but not on that day", () => {
    const ended = barred({ startsAt: d("2020-01-01"), endsAt: d("2023-01-01") });
    expect(runListed(supplierBlacklisted, held(), [ended]).status).toBe("NOT_FIRED");
    const later = barred({ startsAt: d("2026-07-01"), endsAt: null });
    expect(runListed(supplierBlacklisted, held(), [later]).status).toBe("NOT_FIRED");
    // A different company's entry never matches.
    expect(runListed(supplierBlacklisted, held(), [barred({ supplierRegister: "7654321" })]).status).toBe("NOT_FIRED");
  });

  it("an entry with no end date bars from its start onwards", () => {
    expect(runListed(supplierBlacklisted, held(), [barred({ endsAt: null })]).status).toBe("FIRED");
  });

  it("NOT_COMPUTABLE: no list held, no register, or no contract date", () => {
    // Without the list, absence from it says nothing at all.
    const noList = run(supplierBlacklisted, held());
    expect(noList).toMatchObject({ status: "NOT_COMPUTABLE", reason: "no_blacklist" });
    expect(describeSignal(noList).reason).toBe(
      "Хар жагсаалт бүртгэгдээгүй тул жагсаалтад байгаа эсэхийг хэлэх боломжгүй.",
    );
    // A supplier known by name alone is never matched against the list.
    expect(runListed(supplierBlacklisted, held({ supplierRegister: null }), [barred()]).reason).toBe(
      "no_supplier_register",
    );
    expect(runListed(supplierBlacklisted, held({ signedAt: null }), [barred()]).reason).toBe("no_signed_date");
    expect(runListed(supplierBlacklisted, project(), [barred()]).reason).toBe("no_contract");
  });
});

describe("contract-during-complaint", () => {
  const withComplaints = (signedAt: string | null, complaints: ComplaintFact[], status: "FOUND" | "SEARCHED_NOT_FOUND" | "NOT_SEARCHED" = "FOUND") =>
    project({
      tenders: [tender({ complaintSearchStatus: status, complaints })],
      contracts: [contract({ signedAt: signedAt ? d(signedAt) : null })],
    });

  it("FIRED: signed while a complaint was still open", () => {
    const r = run(contractDuringComplaint, withComplaints("2026-06-15", [complaint("2026-06-10", null)]));
    expect(r).toMatchObject({ status: "FIRED", indicatorScore: 1 });
    expect(r.indicator).toMatchObject({ code: "A4.2", critical: true });
    expect(describeSignal(r).lines).toEqual([
      "гэрээ 2026-06-15, тухайн үед хүлээгдэж байсан гомдол: 2026-06-10 → шийдэгдээгүй",
    ]);
  });

  it("FIRED: signed between the complaint and its decision", () => {
    expect(run(contractDuringComplaint, withComplaints("2026-06-15", [complaint("2026-06-10", "2026-06-20")])).status).toBe("FIRED");
  });

  it("NOT_FIRED: signed before the complaint, or after it was decided", () => {
    expect(run(contractDuringComplaint, withComplaints("2026-06-01", [complaint("2026-06-10", "2026-06-20")])).status).toBe("NOT_FIRED");
    expect(run(contractDuringComplaint, withComplaints("2026-06-25", [complaint("2026-06-10", "2026-06-20")])).status).toBe("NOT_FIRED");
    expect(run(contractDuringComplaint, withComplaints("2026-06-15", [], "SEARCHED_NOT_FOUND")).status).toBe("NOT_FIRED");
  });

  it("NOT_COMPUTABLE: the register was not checked, so no complaint on record proves nothing", () => {
    const unchecked = run(contractDuringComplaint, withComplaints("2026-06-15", [], "NOT_SEARCHED"));
    expect(unchecked).toMatchObject({ status: "NOT_COMPUTABLE", reason: "complaints_not_searched" });
    expect(describeSignal(unchecked).reason).toBe(
      "Гомдлын бүртгэлийг шалгаагүй тул гомдол байгаагүй гэж үзэх боломжгүй.",
    );
    expect(run(contractDuringComplaint, withComplaints(null, [complaint("2026-06-10", null)])).reason).toBe("no_signed_date");
    expect(run(contractDuringComplaint, project()).reason).toBe("no_contract");
  });
});

describe("tender-complaint", () => {
  const lodged = (complaints: ComplaintFact[], status: "FOUND" | "SEARCHED_NOT_FOUND" | "NOT_SEARCHED" = "FOUND") =>
    project({ tenders: [tender({ complaintSearchStatus: status, complaints })] });

  it("FIRED: two complaints, or one that was upheld, score 1", () => {
    const two = run(tenderComplaint, lodged([complaint("2026-06-10", "2026-06-20"), complaint("2026-06-11", null)]));
    expect(two).toMatchObject({ status: "FIRED", indicatorScore: 1 });
    const upheld = run(tenderComplaint, lodged([complaint("2026-06-10", "2026-06-20", { outcome: "UPHELD" })]));
    expect(upheld).toMatchObject({ status: "FIRED", indicatorScore: 1 });
    expect(describeSignal(upheld).lines).toEqual(["гомдол 1, үүнээс үндэслэлтэй гэж шийдвэрлэсэн 1"]);
  });

  it("FIRED at 0.5: one complaint that was not upheld", () => {
    const one = run(tenderComplaint, lodged([complaint("2026-06-10", "2026-06-20")]));
    expect(one).toMatchObject({ status: "FIRED", indicatorScore: 0.5 });
  });

  it("NOT_FIRED: the register was checked and holds nothing", () => {
    expect(run(tenderComplaint, lodged([], "SEARCHED_NOT_FOUND"))).toMatchObject({
      status: "NOT_FIRED",
      indicatorScore: 0,
    });
  });

  it("NOT_COMPUTABLE: no tender, or a register nobody checked", () => {
    expect(run(tenderComplaint, project()).reason).toBe("no_tender");
    expect(run(tenderComplaint, lodged([], "NOT_SEARCHED")).reason).toBe("complaints_not_searched");
  });
});

// ------------------------------------- the amendment and registry columns

describe("late-document-amendment (A2.2)", () => {
  // Opening on Thursday 2026-05-07.
  const amended = (documentsAmendedAt: string | null, over: Partial<TenderFact> = {}) =>
    project({
      tenders: [
        tender({
          openedAt: d("2026-05-07"),
          documentsAmendedAt: documentsAmendedAt === null ? null : d(documentsAmendedAt),
          deadlineExtensionCount: 0,
          ...over,
        }),
      ],
    });

  it("FIRED: changed within three working days of the opening, deadline never moved", () => {
    const r = run(lateDocumentAmendment, amended("2026-05-04"));
    expect(r).toMatchObject({ status: "FIRED", indicatorScore: 1 });
    expect(describeSignal(r).lines).toEqual([
      "баримт бичгийг өөрчилсөн 2026-05-04 → нээсэн 2026-05-07: ажлын 3 өдөр, хугацааг сунгаагүй",
    ]);
  });

  it("FIRED at 0.5: four or five working days before", () => {
    expect(run(lateDocumentAmendment, amended("2026-05-01"))).toMatchObject({ status: "FIRED", indicatorScore: 0.5 });
    expect(run(lateDocumentAmendment, amended("2026-04-30"))).toMatchObject({ status: "FIRED", indicatorScore: 0.5 });
  });

  it("NOT_FIRED: six working days before", () => {
    expect(run(lateDocumentAmendment, amended("2026-04-29"))).toMatchObject({ status: "NOT_FIRED", indicatorScore: 0 });
  });

  it("NOT_COMPUTABLE: no amendment date, no extension count, or an extension whose order is unknown", () => {
    expect(run(lateDocumentAmendment, amended(null)).reason).toBe("no_amendment_date");
    expect(run(lateDocumentAmendment, amended("2026-05-04", { deadlineExtensionCount: null })).reason).toBe("no_extension_count");
    expect(run(lateDocumentAmendment, amended("2026-05-04", { deadlineExtensionCount: 1 })).reason).toBe("extension_order_unknown");
    expect(run(lateDocumentAmendment, amended("2026-05-04", { openedAt: null })).reason).toBe("no_opening_date");
    expect(run(lateDocumentAmendment, project()).reason).toBe("no_tender");
  });
});

describe("deadline-extended-repeatedly (A2.4)", () => {
  const extended = (deadlineExtensionCount: number | null) => project({ tenders: [tender({ deadlineExtensionCount })] });

  it("FIRED: three extensions score 1, two score 0.5", () => {
    const three = run(deadlineExtendedRepeatedly, extended(3));
    expect(three).toMatchObject({ status: "FIRED", indicatorScore: 1 });
    expect(describeSignal(three).lines).toEqual(["хүлээн авах хугацааг сунгасан: 3 удаа"]);
    expect(run(deadlineExtendedRepeatedly, extended(2))).toMatchObject({ status: "FIRED", indicatorScore: 0.5 });
  });

  it("NOT_FIRED: one extension, or none on a checked tender", () => {
    expect(run(deadlineExtendedRepeatedly, extended(1)).status).toBe("NOT_FIRED");
    expect(run(deadlineExtendedRepeatedly, extended(0))).toMatchObject({ status: "NOT_FIRED", indicatorScore: 0 });
  });

  it("NOT_COMPUTABLE: a blank count is not zero", () => {
    expect(run(deadlineExtendedRepeatedly, extended(null))).toMatchObject({
      status: "NOT_COMPUTABLE",
      reason: "no_extension_count",
      indicatorScore: null,
    });
    expect(run(deadlineExtendedRepeatedly, project()).reason).toBe("no_tender");
  });
});

describe("evaluation-unextended-over-limit (A3.2)", () => {
  // 2026-05-04 is a Monday; 16 working days later is 2026-05-26.
  const evaluated = (awardedAt: string | null, evaluationExtended: boolean | null) =>
    project({
      tenders: [tender({ openedAt: d("2026-05-04"), awardedAt: awardedAt === null ? null : d(awardedAt), evaluationExtended })],
    });

  it("FIRED: sixteen working days with no extension", () => {
    const r = run(evaluationUnextendedOverLimit, evaluated("2026-05-26", false));
    expect(r).toMatchObject({ status: "FIRED", indicatorScore: 1 });
    expect(describeSignal(r).lines).toEqual([
      "нээсэн 2026-05-04 → шалгаруулсан 2026-05-26: ажлын 16 өдөр (сунгалтгүй үеийн хязгаар 15), сунгаагүй",
    ]);
  });

  it("NOT_FIRED: inside the limit whatever the cell says, or extended", () => {
    expect(run(evaluationUnextendedOverLimit, evaluated("2026-05-25", false)).status).toBe("NOT_FIRED");
    expect(run(evaluationUnextendedOverLimit, evaluated("2026-05-25", null)).status).toBe("NOT_FIRED");
    expect(run(evaluationUnextendedOverLimit, evaluated("2026-05-26", true)).status).toBe("NOT_FIRED");
  });

  it("NOT_COMPUTABLE: past the limit with a blank extension cell, or no award date", () => {
    expect(run(evaluationUnextendedOverLimit, evaluated("2026-05-26", null)).reason).toBe("evaluation_extension_unknown");
    expect(run(evaluationUnextendedOverLimit, evaluated(null, false)).reason).toBe("no_award_date");
    expect(run(evaluationUnextendedOverLimit, evaluated("2026-05-01", false)).reason).toBe("award_dates_inconsistent");
    expect(run(evaluationUnextendedOverLimit, project()).reason).toBe("no_tender");
  });
});

describe("award-notice-not-found (G1.4)", () => {
  const notice = (over: Partial<TenderFact>) => project({ tenders: [tender({ awardedAt: d("2026-06-01"), ...over })] });

  it("FIRED: awarded, looked for, not found", () => {
    const r = run(awardNoticeNotFound, notice({ awardNoticeSearchStatus: "SEARCHED_NOT_FOUND" }));
    expect(r).toMatchObject({ status: "FIRED", category: "DATA_GAP", indicatorScore: 1 });
    expect(describeSignal(r).lines).toEqual(["мэдэгдлийг хайсан, олдоогүй (шалгаруулсан 2026-06-01)"]);
    const noDate = run(awardNoticeNotFound, notice({ awardedAt: null, awardNoticeSearchStatus: "SEARCHED_NOT_FOUND" }));
    expect(noDate.status).toBe("FIRED");
  });

  it("NOT_FIRED: a notice on record, or one that is not due yet", () => {
    expect(run(awardNoticeNotFound, notice({ awardNoticePublishedAt: d("2026-06-03") })).status).toBe("NOT_FIRED");
    expect(run(awardNoticeNotFound, notice({ awardNoticeSearchStatus: "FOUND" })).status).toBe("NOT_FIRED");
    // Awarded on Tuesday 2026-11-10, read on Saturday the 14th: three working days.
    const fresh = notice({ awardedAt: d("2026-11-10"), awardNoticeSearchStatus: "SEARCHED_NOT_FOUND" });
    expect(run(awardNoticeNotFound, fresh).status).toBe("NOT_FIRED");
  });

  it("NOT_COMPUTABLE: a blank date nobody searched for is not a missing notice", () => {
    expect(run(awardNoticeNotFound, notice({}))).toMatchObject({
      status: "NOT_COMPUTABLE",
      reason: "award_notice_not_searched",
    });
    const cancelled = notice({ status: "CANCELLED", awardedAt: null, awardNoticeSearchStatus: "SEARCHED_NOT_FOUND" });
    expect(run(awardNoticeNotFound, cancelled).reason).toBe("tender_not_awarded");
    expect(run(awardNoticeNotFound, project()).reason).toBe("no_tender");
  });
});

describe("retender-after-valid-bids (C1.5)", () => {
  const named = (name: string, evaluationStatus: BidFact["evaluationStatus"], isWinner = false): BidFact => ({
    ...bid(evaluationStatus, isWinner),
    supplierName: name,
    supplierKey: `n:${name.toLowerCase()}`,
    supplierSimilarKey: name.toLowerCase(),
  });
  const rounds = (first: Partial<TenderFact>, second: Partial<TenderFact> = {}) =>
    project({
      tenders: [
        tender({ id: "T-1", status: "CANCELLED", bids: [named("Альфа", "VALID"), named("Бета", "ELIMINATED")], ...first }),
        tender({ id: "T-2", retenderOfId: "T-1", bids: [named("Гамма", "VALID", true)], ...second }),
      ],
    });

  it("FIRED at 1: a qualifying bid came, the tender was repeated and a newcomer won", () => {
    const r = run(retenderAfterValidBids, rounds({}));
    expect(r).toMatchObject({ status: "FIRED", indicatorScore: 1 });
    expect(describeSignal(r).lines).toEqual([
      "T-2: анхны тендер T-1: шаардлага хангасан 1 санал ирсэн ч дахин зарласан; шалгарсан Гамма анхны тендерийн шаардлага хангасан оролцогчдын дунд алга",
    ]);
    expect(r.evidence.map((e) => e.ref)).toEqual(["T-2", "T-1"]);
  });

  it("FIRED at 0.5: the same company won, the winner is unknown, or the first list is partial", () => {
    const same = rounds({}, { bids: [named("Альфа", "VALID", true)] });
    expect(run(retenderAfterValidBids, same)).toMatchObject({ status: "FIRED", indicatorScore: 0.5 });
    const noWinner = rounds({}, { bids: [] });
    expect(run(retenderAfterValidBids, noWinner)).toMatchObject({ status: "FIRED", indicatorScore: 0.5 });
    const partial = rounds({ bidListStatus: "PARTIAL" });
    expect(run(retenderAfterValidBids, partial)).toMatchObject({ status: "FIRED", indicatorScore: 0.5 });
  });

  it("matches a company written with a register in one round and without in the other", () => {
    const byRegister = rounds({}, { bids: [{ ...named("Альфа", "VALID", true), supplierKey: "r:1234567" }] });
    expect(run(retenderAfterValidBids, byRegister).indicatorScore).toBe(0.5);
  });

  it("NOT_FIRED: the whole first round held no qualifying bid", () => {
    const none = rounds({ bids: [named("Бета", "ELIMINATED")] });
    // T-1 itself is not known to be a re-announcement, so the project still reads NOT_COMPUTABLE…
    expect(run(retenderAfterValidBids, none).status).toBe("NOT_COMPUTABLE");
    // …and the re-announced tender on its own is clean.
    const inputs = run(retenderAfterValidBids, none).inputs as { tenders: { tenderId: string; status: string }[] };
    expect(inputs.tenders.find((t) => t.tenderId === "T-2")!.status).toBe("NOT_FIRED");
  });

  it("NOT_COMPUTABLE: not marked as a re-announcement, the original missing, or its list incomplete", () => {
    expect(run(retenderAfterValidBids, project({ tenders: [tender()] })).reason).toBe("retender_unknown");
    const missing = project({ tenders: [tender({ id: "T-2", retenderOfId: "T-1" })] });
    expect(run(retenderAfterValidBids, missing).reason).toBe("original_tender_missing");
    const rejected = rounds({ verificationStatus: "REJECTED" });
    expect(run(retenderAfterValidBids, rejected).reason).toBe("original_tender_missing");
    const unknown = rounds({ bids: [named("Бета", "ELIMINATED")], bidListStatus: "PARTIAL" });
    const inputs = run(retenderAfterValidBids, unknown).inputs as { tenders: { tenderId: string; reason: string }[] };
    expect(inputs.tenders.find((t) => t.tenderId === "T-2")!.reason).toBe("bid_list_not_complete");
    expect(run(retenderAfterValidBids, project()).reason).toBe("no_tender");
  });
});

describe("young-supplier (D3.1)", () => {
  const founded = (supplierFoundedAt: string | null, signedAt: string | null = "2026-06-01") =>
    project({
      contracts: [
        contract({
          supplierFoundedAt: supplierFoundedAt === null ? null : d(supplierFoundedAt),
          signedAt: signedAt === null ? null : d(signedAt),
        }),
      ],
    });

  it("counts whole years, an anniversary only once it is reached", () => {
    expect(fullYearsBetween(d("2025-06-02"), d("2026-06-01"))).toBe(0);
    expect(fullYearsBetween(d("2025-06-01"), d("2026-06-01"))).toBe(1);
    expect(fullYearsBetween(d("2023-06-02"), d("2026-06-01"))).toBe(2);
    expect(fullYearsBetween(d("2023-06-01"), d("2026-06-01"))).toBe(3);
  });

  it("FIRED: under a year scores 1, one to three years 0.5", () => {
    const r = run(youngSupplier, founded("2025-09-01"));
    expect(r).toMatchObject({ status: "FIRED", indicatorScore: 1 });
    expect(describeSignal(r).lines).toEqual(["үүсгэн байгуулагдсан 2025-09-01 → гэрээ 2026-06-01: бүтэн 0 жил"]);
    expect(run(youngSupplier, founded("2025-06-01"))).toMatchObject({ status: "FIRED", indicatorScore: 0.5 });
    expect(run(youngSupplier, founded("2023-06-02"))).toMatchObject({ status: "FIRED", indicatorScore: 0.5 });
  });

  it("NOT_FIRED: three full years or more", () => {
    expect(run(youngSupplier, founded("2023-06-01"))).toMatchObject({ status: "NOT_FIRED", indicatorScore: 0 });
  });

  it("NOT_COMPUTABLE: no founding date, no contract date, or dates the wrong way round", () => {
    expect(run(youngSupplier, founded(null)).reason).toBe("no_founding_date");
    expect(run(youngSupplier, founded("2025-09-01", null)).reason).toBe("no_signed_date");
    expect(run(youngSupplier, founded("2026-09-01")).reason).toBe("founded_after_contract");
    expect(run(youngSupplier, project()).reason).toBe("no_contract");
  });
});

describe("contract-supplier-changed (F1.1)", () => {
  const changed = (supplierChanged: boolean | null) => project({ contracts: [contract({ supplierChanged })] });

  it("FIRED, NOT_FIRED and NOT_COMPUTABLE follow the cell; a blank is never FALSE", () => {
    const fired = run(contractSupplierChanged, changed(true));
    expect(fired).toMatchObject({ status: "FIRED", indicatorScore: 1 });
    expect(describeSignal(fired).lines).toEqual(["гэрээ байгуулснаас хойш гүйцэтгэгч өөрчлөгдсөн гэж бүртгэгдсэн"]);
    expect(run(contractSupplierChanged, changed(false))).toMatchObject({ status: "NOT_FIRED", indicatorScore: 0 });
    expect(run(contractSupplierChanged, changed(null))).toMatchObject({
      status: "NOT_COMPUTABLE",
      reason: "supplier_change_unknown",
      indicatorScore: null,
    });
    expect(run(contractSupplierChanged, project()).reason).toBe("no_contract");
  });
});

describe("contract-extended-repeatedly (F1.2)", () => {
  const extended = (extensionCount: number | null) =>
    project({ contracts: [contract({ extensionCount, extendedEndDate: extensionCount ? d("2027-03-31") : null })] });

  it("FIRED: three extensions score 1, two score 0.5", () => {
    const three = run(contractExtendedRepeatedly, extended(3));
    expect(three).toMatchObject({ status: "FIRED", indicatorScore: 1 });
    expect(describeSignal(three).lines).toEqual([
      "гэрээний хугацааг сунгасан: 3 удаа (анхны дуусах огноо 2026-12-31, сунгасан 2027-03-31)",
    ]);
    expect(run(contractExtendedRepeatedly, extended(2))).toMatchObject({ status: "FIRED", indicatorScore: 0.5 });
  });

  it("NOT_FIRED: one extension or none", () => {
    expect(run(contractExtendedRepeatedly, extended(1)).status).toBe("NOT_FIRED");
    expect(run(contractExtendedRepeatedly, extended(0)).status).toBe("NOT_FIRED");
  });

  it("NOT_COMPUTABLE: a blank count, even with an extended end date on record", () => {
    const r = run(contractExtendedRepeatedly, project({ contracts: [contract({ extendedEndDate: d("2027-03-31") })] }));
    expect(r).toMatchObject({ status: "NOT_COMPUTABLE", reason: "no_contract_extension_count" });
    expect(run(contractExtendedRepeatedly, project()).reason).toBe("no_contract");
  });
});

describe("late-opening (A3.1)", () => {
  // Deadline at 10:00 on the opening date, 2026-05-04.
  const opened = (openedMinutes: number | null, over: Partial<TenderFact> = {}) =>
    project({
      tenders: [tender({ openedAt: d("2026-05-04"), bidDeadlineAt: new Date("2026-05-04T10:00:00Z"), openedMinutes, ...over })],
    });

  it("FIRED: opened more than an hour after the deadline", () => {
    const r = run(lateOpening, opened(11 * 60 + 1));
    expect(r).toMatchObject({ status: "FIRED", indicatorScore: 1 });
    expect(describeSignal(r).lines).toEqual([
      "эцсийн хугацаа 2026-05-04 10:00 → нээсэн 2026-05-04 11:01: 61 минутын дараа (хязгаар 60 минут)",
    ]);
  });

  it("FIRED without a time of day when the opening is on a later date", () => {
    const r = run(lateOpening, opened(null, { openedAt: d("2026-05-05") }));
    expect(r.status).toBe("FIRED");
    expect(describeSignal(r).lines).toEqual([
      "эцсийн хугацаа 2026-05-04 10:00 → нээсэн 2026-05-05: өөр өдөр нээсэн (хязгаар 60 минут)",
    ]);
  });

  it("NOT_FIRED: opened within the hour, the hour itself included", () => {
    expect(run(lateOpening, opened(10 * 60 + 30))).toMatchObject({ status: "NOT_FIRED", indicatorScore: 0 });
    expect(run(lateOpening, opened(11 * 60)).status).toBe("NOT_FIRED");
  });

  it("NOT_COMPUTABLE: no deadline, no time on the same date, or an opening before the deadline", () => {
    expect(run(lateOpening, opened(11 * 60 + 1, { bidDeadlineAt: null })).reason).toBe("no_bid_deadline");
    expect(run(lateOpening, opened(null)).reason).toBe("no_opening_time");
    expect(run(lateOpening, opened(9 * 60)).reason).toBe("opening_before_deadline");
    expect(run(lateOpening, opened(null, { openedAt: null })).reason).toBe("no_opening_date");
    expect(run(lateOpening, project()).reason).toBe("no_tender");
  });
});

describe("cancellation-reason-not-found (C1.2)", () => {
  const ended = (over: Partial<TenderFact>) => project({ tenders: [tender({ status: "CANCELLED", ...over })] });

  it("FIRED: cancelled, the reason looked for and not found", () => {
    const r = run(cancellationReasonNotFound, ended({ cancellationReasonSearchStatus: "SEARCHED_NOT_FOUND" }));
    expect(r).toMatchObject({ status: "FIRED", category: "DATA_GAP", indicatorScore: 1 });
    expect(describeSignal(r).lines).toEqual(["шалгаруулалгүй дууссан, шалтгааныг нийтэлсэн баримтыг хайсан, олдоогүй"]);
  });

  it("NOT_FIRED: the reason was found, or the tender did not end without an award", () => {
    expect(run(cancellationReasonNotFound, ended({ cancellationReasonSearchStatus: "FOUND" })).status).toBe("NOT_FIRED");
    expect(run(cancellationReasonNotFound, ended({ status: "AWARDED" }))).toMatchObject({ status: "NOT_FIRED", indicatorScore: 0 });
    expect(run(cancellationReasonNotFound, ended({ status: "OPEN" })).status).toBe("NOT_FIRED");
  });

  it("NOT_COMPUTABLE: a cancelled tender nobody searched for, or an unknown status", () => {
    expect(run(cancellationReasonNotFound, ended({}))).toMatchObject({
      status: "NOT_COMPUTABLE",
      reason: "cancellation_reason_not_searched",
    });
    expect(run(cancellationReasonNotFound, ended({ status: "UNKNOWN" })).reason).toBe("tender_status_unknown");
    expect(run(cancellationReasonNotFound, project()).reason).toBe("no_tender");
  });
});

// ============================================================ the core index

/** A bid of a given price; the builder above prices nothing. */
function priced(evaluationStatus: BidFact["evaluationStatus"], priceMnt: bigint, isWinner = false, name?: string): BidFact {
  return { ...bid(evaluationStatus, isWinner), priceMnt, ...(name ? { supplierName: name } : {}) };
}

describe("winner-not-lowest-bid (Ү7)", () => {
  const withBids = (bids: BidFact[], over: Partial<TenderFact> = {}) =>
    project({ tenders: [tender({ bidListStatus: "COMPLETE", bids, ...over })] });

  it("scores 1 when a cheaper VALID bid lost", () => {
    const r = run(winnerNotLowestBid, withBids([priced("VALID", 100n, true), priced("VALID", 90n)]));
    expect(r).toMatchObject({ status: "FIRED", indicatorScore: 1 });
  });

  it("scores 0.5 when the only cheaper bid was eliminated", () => {
    // The workbook's BZD-2026-008: the eliminated bid was a shade cheaper.
    const r = run(winnerNotLowestBid, withBids([priced("ELIMINATED", 4_049_177_047n, false, "ЗГБ"), priced("VALID", 4_053_250_000n, true, "Херо")]));
    expect(r).toMatchObject({ status: "FIRED", indicatorScore: 0.5 });
    expect(r.inputs).toMatchObject({ tenders: [{ cheaperEliminatedName: "ЗГБ", cheaperEliminatedPriceMnt: "4049177047" }] });
    expect(describeSignal(r).lines[0]).toContain("хасагдсан бага үнэтэй санал: ЗГБ");
  });

  it("does not fire when every other bid is dearer, valid or not", () => {
    const r = run(winnerNotLowestBid, withBids([priced("VALID", 100n, true), priced("ELIMINATED", 120n), priced("VALID", 110n)]));
    expect(r).toMatchObject({ status: "NOT_FIRED", indicatorScore: 0 });
  });

  it("is not applicable with fewer than two priced bids", () => {
    const one = run(winnerNotLowestBid, withBids([priced("VALID", 100n, true)]));
    expect(one).toMatchObject({ status: "NOT_COMPUTABLE", reason: "single_bid", notApplicable: true, indicatorScore: null });
    // An incomplete list is unknown, not "not applicable".
    const partial = run(winnerNotLowestBid, withBids([priced("VALID", 100n, true)], { bidListStatus: "PARTIAL" }));
    expect(partial).toMatchObject({ reason: "bid_list_not_complete", notApplicable: false });
  });

  it("stays unknown, not Х, while another tender of the project lacks data", () => {
    const facts = project({
      tenders: [
        tender({ id: "T-1", bidListStatus: "COMPLETE", bids: [priced("VALID", 100n, true)] }),
        tender({ id: "T-2", bidListStatus: "UNKNOWN", bids: [] }),
      ],
    });
    expect(run(winnerNotLowestBid, facts)).toMatchObject({ reason: "bid_list_not_complete", notApplicable: false });
  });
});

describe("bid-prices-clustered (Ү8)", () => {
  const two = (a: bigint, b: bigint, over: Partial<TenderFact> = {}) =>
    project({ tenders: [tender({ bidListStatus: "COMPLETE", bids: [priced("VALID", a, true), priced("ELIMINATED", b)], ...over })] });

  it("scores the workbook's examples from two priced bids", () => {
    // BZD-2026-006: 1.76% scores 0.5. BZD-2026-008: 0.05% scores 1.
    const six = run(bidPricesClustered, two(4_246_070_930n, 4_398_612_300n));
    expect(six).toMatchObject({ status: "FIRED", indicatorScore: 0.5 });
    expect(six.inputs).toMatchObject({ tenders: [{ spreadPercent: 1.76 }] });
    const eight = run(bidPricesClustered, two(4_053_250_000n, 4_049_177_047n));
    expect(eight).toMatchObject({ status: "FIRED", indicatorScore: 1 });
    expect(eight.inputs).toMatchObject({ tenders: [{ spreadPercent: 0.05 }] });
  });

  it("does not fire from 2% up", () => {
    expect(run(bidPricesClustered, two(100n, 105n)).status).toBe("NOT_FIRED"); // 2.44%
  });

  it("is not applicable for a complete list of one bid, unknown for a partial one", () => {
    const one = (status: TenderFact["bidListStatus"]) =>
      project({ tenders: [tender({ bidListStatus: status, bids: [priced("VALID", 100n, true)] })] });
    expect(run(bidPricesClustered, one("COMPLETE"))).toMatchObject({ reason: "single_bid", notApplicable: true });
    expect(run(bidPricesClustered, one("PARTIAL"))).toMatchObject({ reason: "too_few_bids", notApplicable: false });
  });
});

describe("contract-near-tender-budget (Ү6)", () => {
  const awarded = (budget: bigint, price: bigint, over: Partial<TenderFact> = {}) =>
    tender({ budgetAmountMnt: budget, bids: [priced("VALID", price, true)], ...over });

  it("uses the winning bid where the project has no contract", () => {
    // BZD-2026-069: one bid of 3.70 billion, 99.27% of the tender's budget.
    const r = run(contractNearTenderBudget, project({ tenders: [awarded(3_730_000_000n, 3_702_729_761n)] }));
    expect(r).toMatchObject({ status: "FIRED", indicatorScore: 1 });
    expect(r.inputs).toMatchObject({ contracts: [{ basis: "winning_bid", percentOfBudget: 99.26 }] });
    expect(describeSignal(r).lines[0]).toContain("шалгарсан саналын үнэ");
  });

  it("prefers the contract when there is one", () => {
    const facts = project({ tenders: [awarded(1000n, 990n)], contracts: [contract({ amountMnt: 900n })] });
    const r = run(contractNearTenderBudget, facts);
    expect(r).toMatchObject({ status: "NOT_FIRED" });
    expect(r.inputs).toMatchObject({ contracts: [{ basis: "contract", percentOfBudget: 90 }] });
  });

  it("leaves anything above 100% to the amount-exceeded indicator", () => {
    const facts = project({ tenders: [awarded(1000n, 990n)], contracts: [contract({ amountMnt: 1001n })] });
    expect(run(contractNearTenderBudget, facts).status).toBe("NOT_FIRED");
    expect(run(contractAboveTenderBudget, facts).status).toBe("FIRED");
  });

  it("has nothing to compare without a contract or a priced winner", () => {
    const cancelled = project({ search: { tender: "FOUND", contract: "NOT_SEARCHED", progress: "NOT_SEARCHED" }, tenders: [awarded(1000n, 990n, { status: "CANCELLED" })] });
    expect(run(contractNearTenderBudget, cancelled)).toMatchObject({ reason: "no_contract", notApplicable: true });
    const unsearched = project({ search: { tender: "FOUND", contract: "NOT_SEARCHED", progress: "NOT_SEARCHED" }, tenders: [tender({ bids: [] })] });
    expect(run(contractNearTenderBudget, unsearched)).toMatchObject({ reason: "no_contract", notApplicable: false });
  });
});

describe("budget-without-tender (Ү1)", () => {
  const decided = (date: string, tender: ProjectFacts["search"]["tender"] = "SEARCHED_NOT_FOUND") =>
    project({ budgetLines: [budgetLine({ decidedAt: d(date) })], search: { tender, contract: "NOT_SEARCHED", progress: "NOT_SEARCHED" } });

  it("scores 1 from six months, 0.5 from three", () => {
    expect(run(budgetWithoutTender, decided("2026-05-01"))).toMatchObject({ status: "FIRED", indicatorScore: 1 }); // 6+ months
    expect(run(budgetWithoutTender, decided("2026-07-20"))).toMatchObject({ status: "FIRED", indicatorScore: 0.5 }); // 3 to 6
    expect(run(budgetWithoutTender, decided("2026-10-01"))).toMatchObject({ status: "NOT_FIRED", indicatorScore: 0 });
  });

  it("decides nothing about a tender nobody looked for", () => {
    expect(run(budgetWithoutTender, decided("2024-01-01", "NOT_SEARCHED"))).toMatchObject({ reason: "tender_not_searched", indicatorScore: null });
  });
});

describe("award-without-contract (Ү1)", () => {
  const awardedOn = (date: string | null, contractSearch: ProjectFacts["search"]["contract"] = "SEARCHED_NOT_FOUND", over: Partial<TenderFact> = {}) =>
    project({
      search: { tender: "FOUND", contract: contractSearch, progress: "NOT_SEARCHED" },
      tenders: [tender({ awardedAt: date ? d(date) : null, ...over })],
    });

  it("scores 1 from 60 days after the award, 0.5 from 30", () => {
    const late = run(awardWithoutContract, awardedOn("2026-09-01")); // 74 days
    expect(late).toMatchObject({ status: "FIRED", category: "DATA_GAP", indicatorScore: 1 });
    expect(describeSignal(late).lines).toEqual(["Шалгаруулсан 2026-09-01, түүнээс хойш 74 хоног, гэрээг хайсан, олдоогүй"]);
    expect(run(awardWithoutContract, awardedOn("2026-10-05"))).toMatchObject({ status: "FIRED", indicatorScore: 0.5 }); // 40 days
    expect(run(awardWithoutContract, awardedOn("2026-11-01"))).toMatchObject({ status: "NOT_FIRED", indicatorScore: 0 });
  });

  it("never fires on a contract nobody looked for, however old the award", () => {
    // The workbook scored BZD-2026-069 here with the search still NOT_SEARCHED.
    const r = run(awardWithoutContract, awardedOn("2023-06-01", "NOT_SEARCHED"));
    expect(r).toMatchObject({ status: "NOT_COMPUTABLE", reason: "contract_not_searched", indicatorScore: null });
    expect(describeSignal(r).reason).toBe("Гэрээг хайгаагүй тул олдоогүй гэж үзэх боломжгүй.");
  });

  it("falls back to the award notice's date, and cannot time a tender with neither", () => {
    const notice = awardedOn(null, "SEARCHED_NOT_FOUND", { awardNoticePublishedAt: d("2026-09-01") });
    expect(run(awardWithoutContract, notice)).toMatchObject({ status: "FIRED", indicatorScore: 1 });
    expect(run(awardWithoutContract, awardedOn(null)).reason).toBe("no_award_date");
  });

  it("does not fire once a contract is recorded, and needs an awarded tender", () => {
    const signed = { ...awardedOn("2026-01-01"), contracts: [contract()] };
    expect(run(awardWithoutContract, signed)).toMatchObject({ status: "NOT_FIRED", indicatorScore: 0 });
    expect(run(awardWithoutContract, awardedOn("2026-01-01", "SEARCHED_NOT_FOUND", { status: "CANCELLED" })).reason).toBe("no_awarded_tender");
    expect(run(awardWithoutContract, project()).reason).toBe("no_tender");
  });
});

describe("handover-not-found (Ү14)", () => {
  const ended = (endDate: string, over: Partial<ContractFact> = {}) =>
    project({ tenders: [tender()], contracts: [contract({ endDate: d(endDate), handoverSearchStatus: "SEARCHED_NOT_FOUND", ...over })] });

  it("scores 1 from 90 days past the end, 0.5 from 30", () => {
    const long = run(handoverNotFound, ended("2026-07-01")); // 136 days
    expect(long).toMatchObject({ status: "FIRED", category: "DATA_GAP", indicatorScore: 1 });
    expect(describeSignal(long).lines).toEqual(["дуусах огноо 2026-07-01, түүнээс хойш 136 хоног, хүлээлцсэн актыг хайсан, олдоогүй"]);
    expect(run(handoverNotFound, ended("2026-10-01"))).toMatchObject({ status: "FIRED", indicatorScore: 0.5 }); // 44 days
    expect(run(handoverNotFound, ended("2026-11-01"))).toMatchObject({ status: "NOT_FIRED", indicatorScore: 0 });
  });

  it("counts from the extended end date", () => {
    expect(run(handoverNotFound, ended("2026-01-01", { extendedEndDate: d("2026-11-01") })).status).toBe("NOT_FIRED");
  });

  it("does not score an act nobody looked for", () => {
    // Every contract in the live sheet is here today: ended, no act, not searched.
    const r = run(handoverNotFound, ended("2025-08-20", { handoverSearchStatus: "NOT_SEARCHED" }));
    expect(r).toMatchObject({ status: "NOT_COMPUTABLE", reason: "handover_not_searched", indicatorScore: null, notApplicable: false });
    // possibly-overdue still reports the gap, as a note that scores nothing.
    expect(run(possiblyOverdue, ended("2025-08-20", { handoverSearchStatus: "NOT_SEARCHED" }))).toMatchObject({ status: "FIRED", indicatorScore: null });
  });

  it("does not fire on a handed-over contract, and needs an end date", () => {
    expect(run(handoverNotFound, ended("2026-01-01", { handedOverAt: d("2026-02-01") })).status).toBe("NOT_FIRED");
    expect(run(handoverNotFound, project({ contracts: [contract({ endDate: null })] })).reason).toBe("no_end_date");
  });

  it("marks the contract stage not applicable only where the contract was looked for", () => {
    const none = (contractSearch: ProjectFacts["search"]["contract"]) =>
      project({ tenders: [tender()], search: { tender: "FOUND", contract: contractSearch, progress: "NOT_SEARCHED" } });
    expect(run(handoverNotFound, none("SEARCHED_NOT_FOUND"))).toMatchObject({ reason: "no_contract", notApplicable: true });
    expect(run(handoverNotFound, none("NOT_SEARCHED"))).toMatchObject({ reason: "no_contract", notApplicable: false });
  });
});
