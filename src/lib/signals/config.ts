/**
 * Every signal threshold, in one place. Changing a threshold changes what a
 * rule means: bump that rule's version in rules.ts too.
 */
export const SIGNAL_CONFIG = {
  /** progress-stale: the latest report is stale when older than this many days before asOfDate. */
  progressStaleDays: 90,
  /** weak-competition-near-budget: contract / tender budget at or above this percentage. */
  nearBudgetPercent: 98,
  /** short-bidding-window: fewer days than this between a tender's publication and its opening. */
  minBiddingDays: 7,
  /** repeat-winner: the supplier holds contracts on at least this many projects. */
  repeatWinnerMinProjects: 2,
  /** repeat-winner: and those contracts are at least this percentage of all recorded contract amounts. */
  repeatWinnerSharePercent: 10,
  /** repeat-winner: not computed while fewer contracts than this are recorded. */
  repeatWinnerMinContracts: 10,
} as const;
