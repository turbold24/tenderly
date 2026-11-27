/**
 * The home page's "Онцлох төслүүд": the largest projects by their headline
 * budgeted cost, in three views. A pick is a way into the data, not a
 * finding: "incomplete" means a step has no record yet, nothing more.
 */
import type { SearchStatus } from "@/generated/prisma/enums";
import { STEPS } from "@/lib/steps";

export const FEATURED_VIEWS = ["budget", "contracted", "incomplete"] as const;
export type FeaturedView = (typeof FEATURED_VIEWS)[number];

type Rankable = {
  id: string;
  /** The four step states in STEPS order. */
  steps: (SearchStatus | null)[];
  /** amountMnt is a digit string; null: unknown. */
  headline: { amountMnt: string | null };
};

const CONTRACT = STEPS.findIndex((s) => s.key === "contract");

const IN_VIEW: Record<FeaturedView, (p: Rankable) => boolean> = {
  budget: () => true,
  contracted: (p) => p.steps[CONTRACT] === "FOUND",
  incomplete: (p) => STEPS.some((_, index) => p.steps[index] !== "FOUND"),
};

/**
 * The first `limit` projects of a view, largest headline amount first; equal
 * amounts in project-number order. A project with no known amount is never
 * picked: there is nothing to rank it by.
 */
export function featuredProjects<T extends Rankable>(projects: readonly T[], view: FeaturedView, limit = 3): T[] {
  return projects
    .filter((p) => p.headline.amountMnt !== null && IN_VIEW[view](p))
    .map((p) => ({ p, amount: BigInt(p.headline.amountMnt as string) }))
    .sort((a, b) => (a.amount === b.amount ? a.p.id.localeCompare(b.p.id) : a.amount < b.amount ? 1 : -1))
    .slice(0, limit)
    .map(({ p }) => p);
}
