/**
 * The four steps of the money trail and the state each one is in. A step is
 * "has data" (FOUND), "searched, not found" or "not searched"; its label,
 * icon and colours come from the search states in lib/states.ts. REJECTED
 * rows are filtered out by the queries, so they never count as data.
 */
import type { SearchStatus } from "@/generated/prisma/enums";
import { STEP_LABELS } from "@/lib/labels";

export type StepKey = keyof typeof STEP_LABELS;

/** Step order and the anchor each step card carries on the project page. */
export const STEPS: { key: StepKey; number: number; anchor: string }[] = [
  { key: "budget", number: 1, anchor: "tusuv" },
  { key: "tender", number: 2, anchor: "tender" },
  { key: "contract", number: 3, anchor: "geree" },
  { key: "funding", number: 4, anchor: "sanhuujilt" },
];

/** The query parameter a link uses to preselect the project list's step filter. */
export const STEP_PARAM = "alkham";

/** The query parameter a link uses to preselect the project list's sort order (project-list.tsx, SORTS). */
export const SORT_PARAM = "erembe";

/**
 * A step's state: FOUND when it has rows, else what the search recorded.
 * null means nothing was recorded about a search (the budget step has no
 * search status); the step card then shows "Мэдээлэл алга".
 */
export function stepState(rowCount: number, search: SearchStatus | null): SearchStatus | null {
  if (rowCount > 0) return "FOUND";
  if (search === null || search === "FOUND") return null;
  return search;
}

/**
 * Per step, in STEPS order, how many of the projects have data at it. Takes
 * each project's four step states, as the project list carries them.
 */
export function stepCounts(projects: { steps: (SearchStatus | null)[] }[]): number[] {
  return STEPS.map((_, index) => projects.filter((p) => p.steps[index] === "FOUND").length);
}

/** A step with nothing recorded about a search: the quietest look, said in words. */
export const NO_INFO = { label: "Мэдээлэл алга" } as const;
