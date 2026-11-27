/**
 * The risk index of the team's workbook (sheet `methodology`, rows 1-8),
 * computed from a project's stored signals.
 *
 *   indicator score  0, 0.5 or 1; blank where no rule could decide it
 *   category score   S = Σ(weight × score) ÷ Σ(weight), covered indicators only
 *   index            100 × Σ(category weight × S) ÷ Σ(covered category weights)
 *
 * Nothing here reads the database or the clock: it takes the signals a page
 * already has, so the number on a page can always be recomputed by hand from
 * the indicators listed beside it.
 *
 * Two rules may score one indicator (A4.3). The indicator then takes the
 * worst of them and still counts once, so a code is never weighted twice.
 */
import { type CatalogueEntry, INDICATOR_CATALOGUE, LIVE_INDICATORS } from "./catalogue";
import {
  CATEGORY_WEIGHTS,
  type IndicatorFamily,
  MIN_INDEX_COVERAGE,
  RISK_LEVELS,
  type RiskLevelKey,
} from "./config";

/** What a page knows about one stored signal; a Signal row or a fresh result. */
export type ScoredSignal = { ruleId: string; indicatorScore: number | null };

export type ScoredIndicator = {
  entry: CatalogueEntry;
  /** 1, 0.5 or 0; null when no rule could decide it for this project. */
  score: number | null;
  ruleIds: string[];
};

export type FamilyScore = {
  family: IndicatorFamily;
  /** The category's weight in percent. */
  weight: number;
  /** S, from 0 to 1; null when the category has nothing covered. */
  score: number | null;
  covered: number;
  /** Indicators of this category a rule can score at all. */
  live: number;
  /** Indicators of this category in the workbook. */
  total: number;
  indicators: ScoredIndicator[];
};

export type RiskLevel = { key: RiskLevelKey; label: string };

export type RiskIndex = {
  /** 0-100, or null when it is not shown; `suppressed` says why. */
  value: number | null;
  level: RiskLevel | null;
  /** Covered indicators ÷ the indicators a rule can score. 0 to 1. */
  coverage: number;
  coveredCount: number;
  /** How many indicators a rule can score at all (the same for every project). */
  liveCount: number;
  /** How many the workbook has (the same for every project). */
  workbookCount: number;
  families: FamilyScore[];
  /** Critical indicators that scored 1; they lift the level on their own. */
  criticalFired: ScoredIndicator[];
  /** True when the level came from a critical indicator, not from the value. */
  liftedByCritical: boolean;
  suppressed: "low_coverage" | null;
};

const FAMILIES = Object.keys(CATEGORY_WEIGHTS) as IndicatorFamily[];

/** The level a value falls in; the bands are half-open, [0, 20), [20, 40), … */
export function levelOf(value: number): RiskLevel {
  const band = RISK_LEVELS.find((l) => value < l.max) ?? RISK_LEVELS[RISK_LEVELS.length - 1]!;
  return { key: band.key, label: band.label };
}

const HIGH = RISK_LEVELS.findIndex((l) => l.key === "HIGH");

/** Rounds to one decimal, the way the workbook's example sheet shows it. */
const round1 = (n: number): number => Math.round(n * 10) / 10;

export function scoreProject(signals: ScoredSignal[]): RiskIndex {
  const byRule = new Map(signals.map((s) => [s.ruleId, s.indicatorScore]));

  // One scored indicator per catalogue code, on the worst of its rules.
  const indicators: ScoredIndicator[] = INDICATOR_CATALOGUE.map((entry) => {
    const scores = entry.ruleIds.map((id) => byRule.get(id) ?? null).filter((s): s is number => s !== null);
    return { entry, score: scores.length === 0 ? null : Math.max(...scores), ruleIds: entry.ruleIds };
  });

  const families: FamilyScore[] = FAMILIES.map((family) => {
    const mine = indicators.filter((i) => i.entry.family === family);
    const covered = mine.filter((i) => i.score !== null);
    const weightSum = covered.reduce((sum, i) => sum + i.entry.weight, 0);
    const scoreSum = covered.reduce((sum, i) => sum + i.entry.weight * (i.score ?? 0), 0);
    return {
      family,
      weight: CATEGORY_WEIGHTS[family],
      score: weightSum === 0 ? null : scoreSum / weightSum,
      covered: covered.length,
      live: mine.filter((i) => i.entry.state === "live").length,
      total: mine.length,
      indicators: mine,
    };
  });

  const scored = families.filter((f) => f.score !== null);
  const weightSum = scored.reduce((sum, f) => sum + f.weight, 0);
  const raw = weightSum === 0 ? null : (100 * scored.reduce((sum, f) => sum + f.weight * (f.score ?? 0), 0)) / weightSum;

  const coveredCount = indicators.filter((i) => i.score !== null).length;
  const coverage = LIVE_INDICATORS.length === 0 ? 0 : coveredCount / LIVE_INDICATORS.length;
  const criticalFired = indicators.filter((i) => i.entry.critical && i.score === 1);

  // Below the coverage floor the number would rest on two or three
  // indicators and read as a finding; the indicators are still listed.
  const suppressed = raw === null || coverage < MIN_INDEX_COVERAGE ? ("low_coverage" as const) : null;
  const value = suppressed === null && raw !== null ? round1(raw) : null;

  let level: RiskLevel | null = value === null ? null : levelOf(value);
  let liftedByCritical = false;
  if (criticalFired.length > 0) {
    const atLeast = RISK_LEVELS[HIGH]!;
    const current = level === null ? -1 : RISK_LEVELS.findIndex((l) => l.key === level!.key);
    if (current < HIGH) {
      level = { key: atLeast.key, label: atLeast.label };
      liftedByCritical = true;
    }
  }

  return {
    value,
    level,
    coverage,
    coveredCount,
    liveCount: LIVE_INDICATORS.length,
    workbookCount: INDICATOR_CATALOGUE.length,
    families,
    criticalFired,
    liftedByCritical,
    suppressed,
  };
}

/** One indicator's scored result, for a page that shows a single code. */
export function indicatorOf(index: RiskIndex, code: string): ScoredIndicator | null {
  return index.families.flatMap((f) => f.indicators).find((i) => i.entry.code === code) ?? null;
}
