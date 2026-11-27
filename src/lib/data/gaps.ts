/**
 * The gap queue: per project, what is still missing from its money trail,
 * largest budget first. Pure counting over the rows of getGapRows (REJECTED
 * rows already left out).
 *
 * A gap is something the data does not have. It is never a finding: "no
 * contract recorded" says nothing about whether a contract exists, and a
 * contract without a handover date says nothing about the work.
 */
import type { SearchStatus } from "@/generated/prisma/enums";
import { resolveBudgets } from "@/lib/budget/effective";
import { type StepKey, stepState } from "@/lib/steps";
import type { GapRows } from "./queries";

/** The steps that have a search status; the budget step has none. */
export type GapStep = Exclude<StepKey, "budget">;

export type Gap =
  /** The step has no rows. `state` is what the search recorded; null: nothing recorded. */
  | { type: GapStep; state: Exclude<SearchStatus, "FOUND"> | null }
  /** Tenders whose bid list is not marked COMPLETE, by tender code (the PM's ID where there is none). */
  | { type: "bidList"; tenders: string[] }
  /** Contracts with no handover date. */
  | { type: "handover"; contracts: number };

export type GapType = Gap["type"] | "unverified";

/** In the order the page lists and filters them. */
export const GAP_TYPES: readonly GapType[] = ["tender", "contract", "funding", "bidList", "handover", "unverified"];

/** UNVERIFIED rows per kind: a count on the project's row, never entries of their own. */
export type UnverifiedCounts = { budgetLines: number; tenders: number; contracts: number; reports: number };

export type GapProject = {
  id: string;
  slug: string;
  name: string;
  districtCode: string;
  /** The effective total cost as a digit string; null when unresolved or not recorded. */
  amountMnt: string | null;
  gaps: Gap[];
  unverified: UnverifiedCounts;
  /** Every type this project is listed under, for the filter. */
  types: GapType[];
};

export type GapTotals = {
  /** Projects in the scope, with or without a gap. */
  projects: number;
  /** Projects listed under each type. */
  byType: Record<GapType, number>;
  /** Tenders whose bid list is not marked COMPLETE, of all tenders. */
  openBidLists: { have: number; of: number };
  /** Contracts with no handover date, of all contracts. */
  noHandover: { have: number; of: number };
};

const unverifiedIn = (rows: { verificationStatus: string }[]) => rows.filter((r) => r.verificationStatus === "UNVERIFIED").length;

export function computeGaps(rows: GapRows): { projects: GapProject[]; totals: GapTotals } {
  const totals: GapTotals = {
    projects: rows.length,
    byType: { tender: 0, contract: 0, funding: 0, bidList: 0, handover: 0, unverified: 0 },
    openBidLists: { have: 0, of: 0 },
    noHandover: { have: 0, of: 0 },
  };

  const projects: GapProject[] = [];
  for (const p of rows) {
    const gaps: Gap[] = [];
    const steps: [GapStep, number, SearchStatus][] = [
      ["tender", p.tenders.length, p.tenderSearchStatus],
      ["contract", p.contracts.length, p.contractSearchStatus],
      ["funding", p.progressReports.length, p.progressSearchStatus],
    ];
    for (const [type, count, search] of steps) {
      const state = stepState(count, search);
      if (state !== "FOUND") gaps.push({ type, state });
    }

    const open = p.tenders.filter((t) => t.bidListStatus !== "COMPLETE");
    totals.openBidLists.have += open.length;
    totals.openBidLists.of += p.tenders.length;
    if (open.length > 0) gaps.push({ type: "bidList", tenders: open.map((t) => t.tenderCode ?? t.id) });

    const noHandover = p.contracts.filter((c) => c.handedOverAt === null).length;
    totals.noHandover.have += noHandover;
    totals.noHandover.of += p.contracts.length;
    if (noHandover > 0) gaps.push({ type: "handover", contracts: noHandover });

    const unverified: UnverifiedCounts = {
      budgetLines: unverifiedIn(p.budgetLines),
      tenders: unverifiedIn(p.tenders),
      contracts: unverifiedIn(p.contracts),
      reports: unverifiedIn(p.progressReports),
    };
    const anyUnverified = Object.values(unverified).some((n) => n > 0);
    if (gaps.length === 0 && !anyUnverified) continue;

    const types: GapType[] = [...gaps.map((g) => g.type), ...(anyUnverified ? (["unverified"] as const) : [])];
    for (const type of types) totals.byType[type] += 1;

    // The same headline amount the project list shows: the first resolved total cost.
    const totalCost = resolveBudgets(p.budgetLines).find((b) => b.scope === "TOTAL_COST");
    projects.push({
      id: p.id,
      slug: p.slug,
      name: p.name,
      districtCode: p.districtCode,
      amountMnt: totalCost?.selected ? totalCost.selected.amountMnt.toString() : null,
      gaps,
      unverified,
      types,
    });
  }

  // Largest budget first; a project with no known amount goes last. The sort is stable, so ties stay in ID order.
  projects.sort((a, b) => {
    if (a.amountMnt === null || b.amountMnt === null) return a.amountMnt === b.amountMnt ? 0 : a.amountMnt === null ? 1 : -1;
    const [x, y] = [BigInt(a.amountMnt), BigInt(b.amountMnt)];
    return x === y ? 0 : x > y ? -1 : 1;
  });
  return { projects, totals };
}
