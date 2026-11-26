/**
 * Every signal threshold, in one place. Changing a threshold changes what a
 * rule means: bump that rule's version in rules.ts too.
 */
export const SIGNAL_CONFIG = {
  /** progress-stale: the latest report is stale when older than this many days before asOfDate. */
  progressStaleDays: 90,
  /** weak-competition-near-budget: contract / tender budget at or above this percentage. */
  nearBudgetPercent: 98,
  /**
   * short-bidding-window: per procurement method (as the source writes it),
   * fewer working days than this from a tender's publication to its opening.
   * A method not listed here is not computed. Each minimum sits one working
   * day under what the data and the law show, because sources differ on
   * whether the day of publication counts:
   * - "арга" (revised law, in force 2024-01-01): at least 15 working days
   *   for an open tender; 42 of the 56 recorded tenders have exactly 15.
   * - "журам" (the earlier law): 30 days, 21 to 22 working days in the data.
   * - comparison method: 5 working days in 8 of the 9 recorded tenders; no
   *   legal text was checked for it.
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
} as const;
