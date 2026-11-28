/**
 * The core risk index of the team's workbook (sheet `Үндсэн индекс (14)`,
 * rows 2-4), computed from a project's stored signals.
 *
 *   indicator score  0, 0.5 or 1; blank where no rule could decide it;
 *                    Х where its step of the trail does not exist
 *   index            100 × Σ(weight × score) ÷ Σ(weight of scored indicators)
 *   coverage         Σ(weight of scored) ÷ Σ(weight of all that are not Х)
 *   shown when       coverage ≥ 50% and at least three indicators scored
 *
 * Nothing here reads the database or the clock: it takes the signals a page
 * already has, so the number on a page can always be recomputed by hand from
 * the indicators listed beside it.
 *
 * Several rules may score one indicator (Ү12). The indicator then takes the
 * worst of them and still counts once, so a code is never weighted twice.
 */
import { MIN_INDEX_COVERAGE, MIN_INDEX_INDICATORS, RISK_LEVELS, type RiskLevelKey } from "./config";
import { CORE_INDICATORS, type CoreIndicator, type CoreStage, STAGE_NAMES } from "./core";

/** What a page knows about one stored signal; a Signal row or a fresh result. */
export type ScoredSignal = { ruleId: string; indicatorScore: number | null; notApplicable?: boolean };

export type ScoredIndicator = {
  entry: CoreIndicator;
  /** 1, 0.5 or 0; null when no rule could decide it for this project. */
  score: number | null;
  /** True when it is blank because its step does not exist here (the workbook's Х). */
  notApplicable: boolean;
  ruleIds: string[];
};

export type StageScore = {
  stage: CoreStage;
  name: string;
  indicators: ScoredIndicator[];
};

export type RiskLevel = { key: RiskLevelKey; label: string };

export type RiskIndex = {
  /** 0-100, or null when it is not shown; `suppressed` says why. */
  value: number | null;
  level: RiskLevel | null;
  /** Scored weight ÷ applicable weight. 0 to 1. */
  coverage: number;
  /** Indicators a rule scored for this project. */
  coveredCount: number;
  /** Indicators that apply to this project: all 14 less those marked Х. */
  applicableCount: number;
  /** How many the core index has (the same for every project). */
  indicatorCount: number;
  indicators: ScoredIndicator[];
  stages: StageScore[];
  /** Critical indicators that scored 1; they lift the level on their own. */
  criticalFired: ScoredIndicator[];
  /** True when the level came from a critical indicator, not from the value. */
  liftedByCritical: boolean;
  /** Why there is no number: too little of the weight scored, or too few indicators. */
  suppressed: "low_coverage" | "too_few_indicators" | null;
};

/** The level a value falls in; the bands are half-open, [0, 20), [20, 40), … */
export function levelOf(value: number): RiskLevel {
  const band = RISK_LEVELS.find((l) => value < l.max) ?? RISK_LEVELS[RISK_LEVELS.length - 1]!;
  return { key: band.key, label: band.label };
}

const HIGH = RISK_LEVELS.findIndex((l) => l.key === "HIGH");

/** Rounds to one decimal, as the workbook's sheets do. */
const round1 = (n: number): number => Math.round(n * 10) / 10;

function scoreIndicator(entry: CoreIndicator, byRule: Map<string, ScoredSignal>): ScoredIndicator {
  const ruleIds = entry.rules.map((r) => r.id);
  const scores: number[] = [];
  let seen = 0;
  let notApplicable = 0;
  for (const rule of entry.rules) {
    const signal = byRule.get(rule.id);
    if (signal === undefined) continue;
    seen += 1;
    if (signal.indicatorScore !== null) scores.push(Math.min(signal.indicatorScore, rule.cap ?? 1));
    else if (signal.notApplicable === true) notApplicable += 1;
  }
  if (scores.length > 0) return { entry, score: Math.max(...scores), notApplicable: false, ruleIds };
  // Х only when every rule behind it says so: one rule that merely lacks data keeps it blank.
  return { entry, score: null, notApplicable: seen > 0 && notApplicable === seen, ruleIds };
}

export function scoreProject(signals: ScoredSignal[]): RiskIndex {
  const byRule = new Map(signals.map((s) => [s.ruleId, s]));
  const indicators = CORE_INDICATORS.map((entry) => scoreIndicator(entry, byRule));

  const scored = indicators.filter((i) => i.score !== null);
  const applicable = indicators.filter((i) => !i.notApplicable);
  const scoredWeight = scored.reduce((sum, i) => sum + i.entry.weight, 0);
  const applicableWeight = applicable.reduce((sum, i) => sum + i.entry.weight, 0);
  const raw =
    scoredWeight === 0 ? null : (100 * scored.reduce((sum, i) => sum + i.entry.weight * (i.score ?? 0), 0)) / scoredWeight;
  const coverage = applicableWeight === 0 ? 0 : scoredWeight / applicableWeight;
  const criticalFired = indicators.filter((i) => i.entry.critical && i.score === 1);

  // Below the coverage floor the number would rest on two or three
  // indicators and read as a finding; the indicators are still listed.
  // The second floor is on the count: with most of the trail marked Х a
  // single indicator can be half the applicable weight (config.ts).
  const suppressed =
    raw === null || coverage < MIN_INDEX_COVERAGE
      ? ("low_coverage" as const)
      : scored.length < MIN_INDEX_INDICATORS
        ? ("too_few_indicators" as const)
        : null;
  const value = suppressed === null && raw !== null ? round1(raw) : null;

  // A critical indicator lifts the level whether or not the number is shown.
  // The workbook's sheet hides it below the floor; a blacklisted winner must
  // not go unmarked because other records are missing.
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

  const stages = (Object.keys(STAGE_NAMES) as unknown as string[]).map((key) => {
    const stage = Number(key) as CoreStage;
    return { stage, name: STAGE_NAMES[stage], indicators: indicators.filter((i) => i.entry.stage === stage) };
  });

  return {
    value,
    level,
    coverage,
    coveredCount: scored.length,
    applicableCount: applicable.length,
    indicatorCount: CORE_INDICATORS.length,
    indicators,
    stages,
    criticalFired,
    liftedByCritical,
    suppressed,
  };
}

/** One indicator's scored result, for a page that shows a single code. */
export function indicatorOf(index: RiskIndex, code: string): ScoredIndicator | null {
  return index.indicators.find((i) => i.entry.code === code) ?? null;
}
