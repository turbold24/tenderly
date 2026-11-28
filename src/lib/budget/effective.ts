/**
 * Effective budget selection (SPEC.md, "Budget rules"; documented in
 * README.md).
 *
 * For each (amountScope, budgetLevel) of a project, separately:
 *   1. ignore REJECTED lines;
 *   2. if there are AMENDED lines, take those with the latest decidedAt;
 *      otherwise take the APPROVED lines with the latest decidedAt;
 *   3. if those lines all have the same amount, that amount is the budget;
 *      if they disagree, the budget is unresolved ("Тодорхойгүй").
 * APPROVED and AMENDED lines are never summed, scopes and levels are never
 * mixed, and levels are never added together.
 */
import type { AmountScope, BudgetLevel, BudgetLineKind, VerificationStatus } from "@/generated/prisma/enums";

export type BudgetLineInput = {
  kind: BudgetLineKind;
  amountScope: AmountScope;
  budgetLevel: BudgetLevel;
  amountMnt: bigint;
  decidedAt: Date;
  verificationStatus: VerificationStatus;
};

export type BudgetResolution<T extends BudgetLineInput> = {
  scope: AmountScope;
  level: BudgetLevel;
  /** The effective line, or null when unresolved. */
  selected: T | null;
  /** Same-date lines that disagree; empty when resolved. */
  conflicting: T[];
  /** Every non-rejected line of this scope and level, oldest first. */
  lines: T[];
};

const SCOPES: AmountScope[] = ["TOTAL_COST", "YEAR_ALLOCATION"];
/** In the order the totals are listed: the local budgets first, the state's last. */
const LEVELS: BudgetLevel[] = ["DISTRICT", "CAPITAL", "SOUM", "AIMAG", "STATE"];

export function resolveBudgets<T extends BudgetLineInput>(allLines: T[]): BudgetResolution<T>[] {
  const lines = allLines
    .filter((l) => l.verificationStatus !== "REJECTED")
    .sort((a, b) => a.decidedAt.getTime() - b.decidedAt.getTime());
  const result: BudgetResolution<T>[] = [];
  for (const scope of SCOPES) {
    for (const level of LEVELS) {
      const group = lines.filter((l) => l.amountScope === scope && l.budgetLevel === level);
      if (group.length === 0) continue;
      result.push({ scope, level, lines: group, ...select(group) });
    }
  }
  return result;
}

function select<T extends BudgetLineInput>(group: T[]): { selected: T | null; conflicting: T[] } {
  const amended = group.filter((l) => l.kind === "AMENDED");
  const pool = amended.length > 0 ? amended : group.filter((l) => l.kind === "APPROVED");
  const latest = Math.max(...pool.map((l) => l.decidedAt.getTime()));
  const candidates = pool.filter((l) => l.decidedAt.getTime() === latest);
  const amounts = new Set(candidates.map((l) => l.amountMnt));
  if (amounts.size > 1) return { selected: null, conflicting: candidates };
  // Same amount in every candidate: prefer a VERIFIED line as the evidence.
  const selected = candidates.find((l) => l.verificationStatus === "VERIFIED") ?? candidates[0]!;
  return { selected, conflicting: [] };
}

export type BudgetTotal = {
  level: BudgetLevel;
  totalMnt: bigint;
  /** Projects whose effective budget at this level is in the total. */
  projectCount: number;
  /** Projects left out because their budget at this level is unresolved. */
  unresolvedCount: number;
  /** True when at least one line in the total is UNVERIFIED. */
  includesUnverified: boolean;
};

/** Sums one scope's effective budgets per level; unresolved projects are counted, not added. */
export function budgetTotals<T extends BudgetLineInput>(
  projects: BudgetResolution<T>[][],
  scope: AmountScope,
): BudgetTotal[] {
  return LEVELS.map((level) => {
    const total: BudgetTotal = { level, totalMnt: 0n, projectCount: 0, unresolvedCount: 0, includesUnverified: false };
    for (const resolutions of projects) {
      const r = resolutions.find((x) => x.scope === scope && x.level === level);
      if (!r) continue;
      if (r.selected === null) {
        total.unresolvedCount += 1;
        continue;
      }
      total.totalMnt += r.selected.amountMnt;
      total.projectCount += 1;
      if (r.selected.verificationStatus === "UNVERIFIED") total.includesUnverified = true;
    }
    return total;
  }).filter((t) => t.projectCount > 0 || t.unresolvedCount > 0);
}
