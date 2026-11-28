/**
 * The fired signals of a set of projects, counted per rule: what a district's
 * overview shows as "Илэрсэн дохио". Pure: takes the project list's rows.
 *
 * A project has at most one result per rule, so a rule's count is a count of
 * projects. The counts of two rules must not be added: one project can carry
 * both. Each group therefore has its own count of projects.
 */
import type { SignalCategory } from "@/generated/prisma/enums";
import { SIGNAL_CATEGORIES } from "@/lib/states";

/** The query parameter a link uses to preselect the project list's signal filter with a rule id. */
export const SIGNAL_PARAM = "dokhio";

type FiredSignal = { ruleId: string; category: SignalCategory; basedOnUnverified: boolean };

export type SignalSummaryRow = {
  ruleId: string;
  /** Projects the rule fired on. */
  projectCount: number;
  /** Of those, the ones where the result rests on unverified rows. */
  unverifiedCount: number;
};

export type SignalSummary = {
  /** Projects with at least one fired signal of any category. */
  projectCount: number;
  /** One group per category, in display order; a category nothing fired in has no rows. */
  groups: { category: SignalCategory; projectCount: number; rows: SignalSummaryRow[] }[];
};

/** `projects` carry their FIRED signals only, as getProjectList returns them. */
export function signalSummary(projects: { signals: FiredSignal[] }[]): SignalSummary {
  const groups = SIGNAL_CATEGORIES.map((category) => {
    const rows = new Map<string, SignalSummaryRow>();
    let projectCount = 0;
    for (const p of projects) {
      const mine = p.signals.filter((s) => s.category === category);
      if (mine.length > 0) projectCount += 1;
      for (const s of mine) {
        const row = rows.get(s.ruleId) ?? { ruleId: s.ruleId, projectCount: 0, unverifiedCount: 0 };
        row.projectCount += 1;
        if (s.basedOnUnverified) row.unverifiedCount += 1;
        rows.set(s.ruleId, row);
      }
    }
    return {
      category,
      projectCount,
      // Most projects first; the rule id settles a tie, so the order is stable.
      rows: [...rows.values()].sort((a, b) => b.projectCount - a.projectCount || a.ruleId.localeCompare(b.ruleId)),
    };
  });
  return { projectCount: projects.filter((p) => p.signals.length > 0).length, groups };
}
