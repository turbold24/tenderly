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
   * These are the minimums the law states, as the indicator workbook writes
   * them ("< 15 ажлын өдөр"). An earlier version of this rule took one
   * working day off each, because sources differ on whether the day of
   * publication counts; the workbook settles it, so the law's own numbers are
   * used and the rule's version was bumped.
   * - "арга" (revised law, in force 2024-01-01): 15 working days for an open
   *   tender (32.3); 42 of the 56 recorded tenders have exactly 15.
   * - "журам" (the earlier law): 30 calendar days, 21 to 22 working days in
   *   the data; kept at 21.
   * - comparison method (34.4): 5 working days.
   */
  minBiddingWorkingDays: {
    "Нээлттэй тендер шалгаруулалтын арга": 15,
    "Нээлттэй тендер шалгаруулалтын журам": 21,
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
  /** C1.3: how much more expensive the winner is than the cheapest valid bid, in percent. */
  winnerPremiumPercent: { high: 5 },
  /** C1.4: share of bidders eliminated, in percent, with at least minBidders bids. */
  eliminatedSharePercent: { high: 75, medium: 50, minBidders: 3 },
  /** D2.2: coefficient of variation of the bid prices, in percent, with at least minBids priced bids. */
  bidSpreadPercent: { high: 2, medium: 5, minBids: 3 },
  /** D3.2: contract amount as a multiple of the supplier's largest earlier contract here. */
  contractJump: { high: 5, medium: 3 },
  /** E1.1: contract / tender budget, in percent. Above 100 is E1.2, not this. */
  contractToBudgetPercent: { high: 98, medium: 95 },
  /** G1.9: months from the budget decision with no tender recorded. */
  tenderDelayMonths: 6,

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
  categorySharePercent: { high: 50, medium: 30, minContracts: 3 },
  /** D3.4: contracts one buyer gave one supplier in one category in one year. */
  repeatInCategory: { high: 3, medium: 2 },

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

/**
 * Category weights of the index, in percent (workbook, sheet `methodology`).
 * They sum to 100, but the formula never assumes it: a category with no
 * computable indicator drops out of the denominator.
 */
export const CATEGORY_WEIGHTS = {
  A: 15,
  B: 10,
  C: 20,
  D: 20,
  E: 15,
  F: 5,
  G: 15,
} as const;

export type IndicatorFamily = keyof typeof CATEGORY_WEIGHTS;

export const FAMILY_NAMES: Record<IndicatorFamily, string> = {
  A: "Хугацаа",
  B: "Худалдан авах арга",
  C: "Өрсөлдөөн",
  D: "Оролцогч компани",
  E: "Үнэ ба санхүүжилт",
  F: "Гэрээний өөрчлөлт",
  G: "Ил тод байдал",
};

/** Why each category carries the weight it does (workbook, sheet `methodology`). */
export const FAMILY_RATIONALE: Record<IndicatorFamily, string> = {
  A: "Хуулийн хугацааны зөрчил тодорхой, тооцоход хялбар. IMF WP/22/94-д хүлээн авах болон шийдвэрийн хугацааг дохио болгосон.",
  B: "Тендер хуваах нь ҮАГ-ын аудитаар Монголд бодитоор илэрсэн зөрчил. Индикатор цөөн тул жин бага.",
  C: "Нэг оролцогчтой тендер нь олон улсын судалгаанд хамгийн баталгаатай дохио (Fazekas & Kocsis; IMF).",
  D: "Хуйвалдаан, ашиг сонирхлын зөрчил нь авлигын шууд механизм. Өгөгдөл олоход хэцүү ч ач холбогдол өндөр.",
  E: "Гэрээний үнэ ба төсөвт өртгийн харьцаа үнийн хэтрэлттэй холбоотой (IMF: нэг дохио тутамд 1-5%).",
  F: "2 индикатор, гэрээний өөрчлөлтийн өгөгдөл хязгаарлагдмал.",
  G: "Мэдээлэл нийтлэхгүй байх нь өөрөө эрсдэл. Tenderly-ийн бүрэн байдлын шалгалт энд орно.",
};

/** Risk bands of the index (workbook, sheet `methodology`, row 7). */
export const RISK_LEVELS = [
  { key: "LOW", label: "Бага", max: 20 },
  { key: "MEDIUM", label: "Дунд", max: 40 },
  { key: "HIGH", label: "Өндөр", max: 60 },
  { key: "VERY_HIGH", label: "Маш өндөр", max: Infinity },
] as const;

export type RiskLevelKey = (typeof RISK_LEVELS)[number]["key"];

/**
 * The index is not published below this share of indicators computable.
 * The workbook requires coverage to be shown beside the index (row 8); with
 * the data we have today a project can rest on two or three indicators, and
 * a number built on those would read as a finding rather than a measurement.
 * Such a project shows its indicators and its coverage, and no index.
 */
export const MIN_INDEX_COVERAGE = 0.4;
