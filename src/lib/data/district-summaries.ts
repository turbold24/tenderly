/**
 * One row per Ulaanbaatar district for the city pages: how many projects it
 * has and its total budgeted cost. A district with no projects has
 * `projectCount` 0 and no pages yet.
 */
import { type BudgetTotal, budgetTotals, resolveBudgets } from "@/lib/budget/effective";
import { DISTRICTS, type District } from "@/lib/districts";
import type { getProjectList } from "./queries";

type ProjectRows = Awaited<ReturnType<typeof getProjectList>>;

export type DistrictSummary = {
  district: District;
  projectCount: number;
  /** The total budgeted cost per budget level; levels are never added together. */
  totals: BudgetTotal[];
};

export function districtSummaries(projects: ProjectRows): DistrictSummary[] {
  return DISTRICTS.map((district) => {
    const own = projects.filter((p) => p.districtCode === district.code);
    return {
      district,
      projectCount: own.length,
      totals: budgetTotals(own.map((p) => resolveBudgets(p.budgetLines)), "TOTAL_COST"),
    };
  });
}
