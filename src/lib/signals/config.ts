/**
 * Every signal threshold, in one place. Changing a threshold changes what a
 * rule means: bump that rule's version in rules.ts too.
 *
 * The numbers under "indicator thresholds" come from the team's indicator
 * workbook ("Tenderly risk indicators", sheet `indicators for tenderly`,
 * columns H and I). Where the sheet gives two conditions, `high` scores 1
 * and `medium` scores 0.5; see score.ts.
 */
export const SIGNAL_CONFIG = {
  /** progress-stale: the latest report is stale when older than this many days before asOfDate. */
  progressStaleDays: 90,
  /** weak-competition-near-budget: contract / tender budget at or above this percentage. */
  nearBudgetPercent: 98,
  /**
   * short-bidding-window (A1.1): per procurement method (as the source writes
   * it), fewer working days than this from a tender's publication to its
   * opening. A method not listed here is not computed.
   *
   * These are the numbers the core index writes for Ү4 (workbook "Tenderly –
   * Авлигын эрсдэлийн индекс (CRI)", sheet `Үндсэн индекс (14)`): fewer than
   * 14, 20 and 5 working days. The earlier workbook said 15 for an open
   * tender, and this rule used 15 and 21 until version 4; the question of
   * which is right has gone back to the workbook's author.
   * - "арга" (revised law, in force 2024-01-01): 71 of the 94 recorded
   *   tenders run exactly 15 working days and 7 run 14, none fewer.
   * - "журам" (the earlier law): 30 calendar days, 21 to 22 working days in
   *   the data.
   * - comparison method (34.4): 5 working days.
   *
   * The workbook also gives Ү4 a middle band, "the minimum + 1 working day".
   * Read as 15 days it would score three quarters of all open tenders 0.5
   * for using the usual period, so it is not applied until the author says
   * what it means in days.
   */
  minBiddingWorkingDays: {
    "Нээлттэй тендер шалгаруулалтын арга": 14,
    "Нээлттэй тендер шалгаруулалтын журам": 20,
    "Харьцуулалтын арга": 5,
  },
  /** repeat-winner: the supplier holds contracts on at least this many projects. */
  repeatWinnerMinProjects: 2,
  /** repeat-winner: and those contracts are at least this percentage of all recorded contract amounts. */
  repeatWinnerSharePercent: 10,
  /** repeat-winner: not computed while fewer contracts than this are recorded. */
  repeatWinnerMinContracts: 10,

  // ------------------------------------------------- indicator thresholds

  /** A1.3: bidding window as a multiple of the median for the same method. */
  longBiddingWindow: { high: 2, medium: 1.5, minSameMethod: 5 },
  /** A5.1: month a tender was published (1-12). December is the stronger signal. */
  yearEndMonths: { high: [12], medium: [11] },
  /** B1.3: procurement methods that are not an open tender, by the words the source uses. */
  closedMethods: {
    high: ["шууд гэрээ", "хязгаарлагдмал"],
    medium: ["харьцуулалт"],
  },
  /** C1.1: how many bidders took part. */
  bidderCount: { high: 1, medium: 2 },
  /** C1.4: share of bidders eliminated, in percent, with at least minBidders bids. */
  eliminatedSharePercent: { high: 75, medium: 50, minBidders: 3 },
  /** Ү8 (D2.2): coefficient of variation of the bid prices, in percent, with at least minBids priced bids. */
  bidSpreadPercent: { high: 1, medium: 2, minBids: 2 },
  /** D3.2: contract amount as a multiple of the supplier's largest earlier contract here. */
  contractJump: { high: 5, medium: 3 },
  /** E1.1: contract / tender budget, in percent. Above 100 is E1.2, not this. */
  contractToBudgetPercent: { high: 98, medium: 95 },
  /** Ү1 (G1.9): months from the budget decision with the tender looked for and not found. */
  tenderDelayMonths: { high: 6, medium: 3 },
  /** Ү1: days from the award with the contract looked for and not found. */
  contractDelayDays: { high: 60, medium: 30 },
  /** Ү14: days past a contract's end with the handover act looked for and not found. */
  handoverDelayDays: { high: 90, medium: 30 },

  // --------------------------- indicators the new sheet columns unlock

  /** A3.3: working days from the opening to the award, extensions included. */
  maxEvaluationWorkingDays: 30,
  /** A3.4: an evaluation this short, with at least minBidders bidders. */
  shortEvaluation: { high: 1, medium: 2, minBidders: 3 },
  /** A4.1: working days the law leaves between the award notice and the contract. */
  minDaysNoticeToContract: 6,
  /** G1.5: working days from the award to publishing the notice. */
  maxDaysAwardToNotice: 5,
  /** D3.3: a supplier's share of one category's contract spend in one year, in percent. */
  categorySharePercent: { high: 50, medium: 30 },
  /** D3.4: contracts one buyer gave one supplier in one category in one year. */
  repeatInCategory: { high: 3, medium: 2 },
  /** Ү10: neither of the two above is computed while the category has fewer contracts than this. */
  categoryMinContracts: 10,

  // ------------------------- indicators the two new sheet tabs unlock

  /** G1.8: complaints about one tender. One upheld complaint scores 1 on its own. */
  complaintCount: { high: 2, medium: 1 },

  // ------------- indicators the amendment and registry columns unlock

  /** A2.2: working days from the last change of the tender documents to the opening, with no extension. */
  lateAmendmentWorkingDays: { high: 3, medium: 5 },
  /** A2.4: times the bid deadline was moved later. */
  deadlineExtensions: { high: 3, medium: 2 },
  /** A3.2: working days from the opening to the award where the evaluation was not extended (24.1). */
  maxEvaluationWorkingDaysUnextended: 15,
  /** D3.1: full years from the supplier's founding to the contract; below `high` scores 1, below `medium` 0.5. */
  youngSupplierYears: { high: 1, medium: 3 },
  /** F1.2: times a contract's end date was moved later. */
  contractExtensions: { high: 3, medium: 2 },
  /** A3.1: minutes the law leaves between the bid deadline and the opening (23.1). */
  maxMinutesDeadlineToOpening: 60,
} as const;

export type IndicatorFamily = "A" | "B" | "C" | "D" | "E" | "F" | "G";

/** The seven categories the workbook's full list of 55 indicators is grouped in. */
export const FAMILY_NAMES: Record<IndicatorFamily, string> = {
  A: "Хугацаа",
  B: "Худалдан авах арга",
  C: "Өрсөлдөөн",
  D: "Оролцогч компани",
  E: "Үнэ ба санхүүжилт",
  F: "Гэрээний өөрчлөлт",
  G: "Ил тод байдал",
};

/** Risk bands of the index (workbook, sheet `Үндсэн индекс (14)`, row 4). */
export const RISK_LEVELS = [
  { key: "LOW", label: "Бага", max: 20 },
  { key: "MEDIUM", label: "Дунд", max: 40 },
  { key: "HIGH", label: "Өндөр", max: 60 },
  { key: "VERY_HIGH", label: "Маш өндөр", max: Infinity },
] as const;

export type RiskLevelKey = (typeof RISK_LEVELS)[number]["key"];

/**
 * The index is not published below this share of the applicable weight
 * scored (workbook, sheet `Үндсэн индекс (14)`, row 3: "50%-иас дээш бол
 * оноог харуулна"). Coverage is scored weight ÷ applicable weight: an
 * indicator marked Х (not applicable) leaves both sides, a blank one stays
 * in the denominator. Below the floor a project shows its indicators and
 * its coverage, and no number.
 */
export const MIN_INDEX_COVERAGE = 0.5;

/**
 * Nor is it published on fewer scored indicators than this, whatever the
 * coverage. This floor is ours, not the workbook's. Х leaves the coverage
 * denominator, so a project whose tender was looked for and not found has
 * every later indicator marked Х and reaches 50% coverage on Ү1 alone: the
 * workbook's formula would publish "100, Маш өндөр" from one indicator.
 */
export const MIN_INDEX_INDICATORS = 3;
