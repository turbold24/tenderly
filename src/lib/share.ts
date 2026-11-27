/**
 * What a shared link says about a project: its budget and how far the money
 * trail goes. The preview image (app/tusul/[slug]/opengraph-image.tsx) and
 * the page's description both read this, so the two never disagree. The
 * wording is the project page's own.
 */
import type { SearchStatus } from "@/generated/prisma/enums";
import { type BudgetLineInput, resolveBudgets } from "@/lib/budget/effective";
import { formatMntCompact } from "@/lib/format";
import { AMOUNT_SCOPE, UNKNOWN_AMOUNT } from "@/lib/labels";

export type ShareFacts = {
  /** "1.06 тэрбум ₮"; "2 түвшний төсөв" when several levels each give a total; else "дүн тодорхойгүй". */
  budget: string;
  /** False when there is no single amount to show: the image sets the words smaller than a figure. */
  budgetIsAmount: boolean;
  /** Steps of the trail with data, out of `total`. */
  found: number;
  total: number;
  /** One line for the link's description. */
  description: string;
};

/** Read under the count, as on the project page's "Мөнгөний мөр" tile. */
export const TRAIL_FOUND_LABEL = "шатны баримт олдсон";

/**
 * The total cost is given only when the data has exactly one: totals of
 * several budget levels are never added together, and an unresolved one is
 * unknown, never zero.
 */
export function shareFacts(budgetLines: BudgetLineInput[], steps: (SearchStatus | null)[]): ShareFacts {
  const totals = resolveBudgets(budgetLines).filter((r) => r.scope === "TOTAL_COST");
  const amount = totals.length === 1 ? (totals[0]!.selected?.amountMnt ?? null) : null;
  const budget = totals.length > 1 ? `${totals.length} түвшний төсөв` : amount === null ? UNKNOWN_AMOUNT : formatMntCompact(amount);
  const found = steps.filter((s) => s === "FOUND").length;
  return {
    budget,
    budgetIsAmount: amount !== null,
    found,
    total: steps.length,
    description: `${AMOUNT_SCOPE.TOTAL_COST}: ${budget}. Мөнгөний мөр: ${found} / ${steps.length} ${TRAIL_FOUND_LABEL}.`,
  };
}
