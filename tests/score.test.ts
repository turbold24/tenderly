import { describe, expect, it } from "vitest";
import { INDICATOR_CATALOGUE, LIVE_INDICATORS, familyCounts } from "@/lib/signals/catalogue";
import { FAMILY_NAMES, MIN_INDEX_COVERAGE, MIN_INDEX_INDICATORS, RISK_LEVELS } from "@/lib/signals/config";
import { CORE_INDICATORS, CORE_RULE_IDS, CORE_WEIGHT, isNotApplicable } from "@/lib/signals/core";
import { RULES } from "@/lib/signals/rules";
import { type ScoredSignal, indicatorOf, levelOf, scoreProject } from "@/lib/signals/score";

type Cell = number | "Х" | null;

/**
 * A project as one column of the workbook's sheet: a score, Х, or blank per
 * core code. Every rule behind a code gets the same cell; a blank code has
 * no signal at all.
 */
function column(cells: Record<string, Cell>): ScoredSignal[] {
  return CORE_INDICATORS.flatMap((i) => {
    const cell = cells[i.code] ?? null;
    if (cell === null) return [];
    return i.rules.map((r) =>
      cell === "Х" ? { ruleId: r.id, indicatorScore: null, notApplicable: true } : { ruleId: r.id, indicatorScore: cell },
    );
  });
}

/** Every indicator that has a rule decided at `score`. */
function everything(score: number): ScoredSignal[] {
  return column(Object.fromEntries(CORE_INDICATORS.map((i) => [i.code, score])));
}

describe("indicator catalogue", () => {
  it("holds the workbook's 55 indicators, with the category counts of its methodology sheet", () => {
    expect(INDICATOR_CATALOGUE).toHaveLength(55);
    expect(Object.fromEntries(Object.keys(FAMILY_NAMES).map((f) => [f, familyCounts(f as "A").total]))).toEqual({
      A: 15,
      B: 3,
      C: 8,
      D: 14,
      E: 4,
      F: 2,
      G: 9,
    });
  });

  it("gives every indicator a unique code and, unless live, what it needs", () => {
    const codes = INDICATOR_CATALOGUE.map((e) => e.code);
    expect(new Set(codes).size).toBe(codes.length);
    for (const e of INDICATOR_CATALOGUE) {
      expect(e.code, e.code).toMatch(/^[A-G]\d\.\d$/);
      expect(e.code.startsWith(e.family), e.code).toBe(true);
      if (e.state === "live") {
        expect(e.ruleIds.length, e.code).toBeGreaterThan(0);
        expect(e.needs, e.code).toBeNull();
      } else {
        expect(e.ruleIds, e.code).toEqual([]);
        expect(e.needs, e.code).toBeTruthy();
      }
      // A legal-violation indicator scores 0 or 1 unless the workbook itself
      // gives it a middle condition (G1.9 does).
      if (e.medium === null) expect(["LEGAL", "RISK"]).toContain(e.kind);
    }
  });

  it("matches the rules in both directions, with the same weight and kind", () => {
    const scored = RULES.filter((r) => r.indicator !== null);
    for (const rule of scored) {
      const entry = INDICATOR_CATALOGUE.find((e) => e.code === rule.indicator!.code);
      expect(entry, rule.id).toBeDefined();
      expect(entry!.state, rule.id).toBe("live");
      expect(entry!.ruleIds, rule.id).toContain(rule.id);
      expect(entry!.weight, rule.id).toBe(rule.indicator!.weight);
      expect(entry!.kind, rule.id).toBe(rule.indicator!.kind);
      expect(entry!.critical, rule.id).toBe(rule.indicator!.critical);
    }
    for (const entry of LIVE_INDICATORS) {
      for (const ruleId of entry.ruleIds) {
        expect(RULES.find((r) => r.id === ruleId), entry.code).toBeDefined();
      }
    }
  });

  it("names the six critical indicators of the workbook", () => {
    expect(INDICATOR_CATALOGUE.filter((e) => e.critical).map((e) => e.code)).toEqual([
      "A4.2",
      "D1.1",
      "D1.3",
      "D2.1",
      "D2.4",
      "D2.5",
    ]);
  });
});

describe("core indicators", () => {
  it("are the workbook's 14, weighing 34 in all, with Ү11 and Ү12 critical", () => {
    expect(CORE_INDICATORS.map((i) => i.code)).toEqual(Array.from({ length: 14 }, (_, n) => `Ү${n + 1}`));
    expect(CORE_WEIGHT).toBe(34);
    expect(CORE_INDICATORS.filter((i) => i.weight === 3).map((i) => i.code)).toEqual(["Ү1", "Ү2", "Ү3", "Ү5", "Ү11", "Ү12"]);
    expect(CORE_INDICATORS.filter((i) => i.critical).map((i) => i.code)).toEqual(["Ү11", "Ү12"]);
  });

  it("name rules that exist, each under one indicator, and say what the rest need", () => {
    const seen = new Set<string>();
    for (const i of CORE_INDICATORS) {
      for (const r of i.rules) {
        expect(RULES.find((rule) => rule.id === r.id), `${i.code} ${r.id}`).toBeDefined();
        expect(seen.has(r.id), r.id).toBe(false);
        seen.add(r.id);
      }
      if (i.rules.length === 0) expect(i.needs, i.code).toBeTruthy();
      else expect(i.needs, i.code).toBeNull();
      for (const code of i.replaces) expect(INDICATOR_CATALOGUE.find((e) => e.code === code), code).toBeDefined();
    }
    expect(CORE_INDICATORS.filter((i) => i.rules.length === 0).map((i) => i.code)).toEqual(["Ү2"]);
    expect(seen).toEqual(new Set(CORE_RULE_IDS));
  });

  it("call a step not applicable only when it was looked for and is not there", () => {
    const project = (tender: string, contract: string, statuses: string[] = []) => ({
      search: { tender, contract },
      tenders: statuses.map((status) => ({ status })),
    });
    expect(isNotApplicable("single_bid", project("FOUND", "NOT_SEARCHED"))).toBe(true);
    expect(isNotApplicable("no_contract", project("FOUND", "NOT_SEARCHED", ["AWARDED"]))).toBe(false);
    expect(isNotApplicable("no_contract", project("FOUND", "SEARCHED_NOT_FOUND", ["AWARDED"]))).toBe(true);
    expect(isNotApplicable("no_contract", project("FOUND", "NOT_SEARCHED", ["CANCELLED", "CANCELLED"]))).toBe(true);
    expect(isNotApplicable("no_contract", project("FOUND", "NOT_SEARCHED", ["CANCELLED", "UNKNOWN"]))).toBe(false);
    expect(isNotApplicable("no_tender", project("NOT_SEARCHED", "NOT_SEARCHED"))).toBe(false);
    expect(isNotApplicable("no_tender", project("SEARCHED_NOT_FOUND", "NOT_SEARCHED"))).toBe(true);
    expect(isNotApplicable("no_tender_budget", project("SEARCHED_NOT_FOUND", "SEARCHED_NOT_FOUND"))).toBe(false);
    expect(isNotApplicable(null, project("SEARCHED_NOT_FOUND", "SEARCHED_NOT_FOUND"))).toBe(false);
  });
});

describe("risk index", () => {
  it("puts a value in the band the workbook gives it", () => {
    expect(levelOf(0).label).toBe("Бага");
    expect(levelOf(19.9).label).toBe("Бага");
    expect(levelOf(20).label).toBe("Дунд");
    expect(levelOf(39.9).label).toBe("Дунд");
    expect(levelOf(40).label).toBe("Өндөр");
    expect(levelOf(59.9).label).toBe("Өндөр");
    expect(levelOf(60).label).toBe("Маш өндөр");
    expect(levelOf(100).label).toBe("Маш өндөр");
    expect(RISK_LEVELS.map((l) => l.label)).toEqual(["Бага", "Дунд", "Өндөр", "Маш өндөр"]);
  });

  // The four projects of the workbook's sheet `Баянзүрх_ 4 төсөл`, cell for
  // cell. Ү2, Ү9, Ү10 and Ү11 are blank there, as they are here.
  const common = { Ү1: 0, Ү3: 0, Ү4: 0, Ү5: 1, Ү12: 0, Ү13: 0, Ү14: 1 } as const;
  it.each([
    ["BZD-2026-006", { ...common, Ү6: 0, Ү7: 0, Ү8: 0.5 }, 25, "Дунд", 24 / 34],
    ["BZD-2026-007", { ...common, Ү6: 1, Ү7: 0.5, Ү8: 0.5 }, 37.5, "Дунд", 24 / 34],
    ["BZD-2026-008", { ...common, Ү6: 1, Ү7: 0.5, Ү8: 1 }, 41.7, "Өндөр", 24 / 34],
    ["BZD-2026-069", { Ү1: 1, Ү3: 0, Ү4: 0, Ү5: 1, Ү6: 1, Ү7: "Х", Ү8: "Х", Ү12: "Х", Ү13: "Х", Ү14: "Х" }, 61.5, "Маш өндөр", 13 / 23],
  ] as [string, Record<string, Cell>, number, string, number][])(
    "reproduces the workbook's %s",
    (_id, cells, value, level, coverage) => {
      const index = scoreProject(column(cells));
      expect(index.value).toBe(value);
      expect(index.level?.label).toBe(level);
      expect(index.coverage).toBeCloseTo(coverage, 10);
      expect(index.liftedByCritical).toBe(false);
    },
  );

  it("is 0 when nothing fired and 100 when everything did", () => {
    expect(scoreProject(everything(0))).toMatchObject({ value: 0, suppressed: null });
    expect(scoreProject(everything(1))).toMatchObject({ value: 100, suppressed: null });
    // Ү12's standstill rule is capped at 0.5 and is the worst of its three at 0.5 too.
    expect(scoreProject(everything(0.5)).value).toBe(50);
  });

  it("weighs the indicators directly, with no category in between", () => {
    // Ү5 (weight 3) fired, Ү6 and Ү8 (weight 2 each) did not: 3 of 7.
    const index = scoreProject(column({ Ү5: 1, Ү6: 0, Ү8: 0 }));
    expect(index.coveredCount).toBe(3);
    expect(index.suppressed).toBe("low_coverage");
    const full = scoreProject([...everything(0).filter((s) => s.ruleId !== "single-bidder"), { ruleId: "single-bidder", indicatorScore: 1 }]);
    expect(full.value).toBe(Math.round((1000 * 3) / 31) / 10);
  });

  it("scores an indicator once on the worst of its rules", () => {
    const index = scoreProject([
      { ruleId: "contract-before-tender-opening", indicatorScore: 0 },
      { ruleId: "funding-before-contract", indicatorScore: 1 },
    ]);
    expect(indicatorOf(index, "Ү12")).toMatchObject({ score: 1, notApplicable: false });
    expect(index.coveredCount).toBe(1);
  });

  it("caps the standstill rule at 0.5, so it never fires the critical override", () => {
    const index = scoreProject([...everything(0).filter((s) => s.ruleId !== "contract-soon-after-notice"), { ruleId: "contract-soon-after-notice", indicatorScore: 1 }]);
    expect(indicatorOf(index, "Ү12")!.score).toBe(0.5);
    expect(index.criticalFired).toEqual([]);
    expect(index.liftedByCritical).toBe(false);
  });

  it("measures coverage by weight, leaving Х out and a blank in", () => {
    const all = scoreProject(everything(0));
    // Only Ү2 has no rule: 31 of 34.
    expect(all.coverage).toBeCloseTo(31 / 34, 10);
    expect(all).toMatchObject({ coveredCount: 13, applicableCount: 14, indicatorCount: 14 });

    const blank = scoreProject(column({ Ү5: 1 }));
    expect(blank.coverage).toBeCloseTo(3 / 34, 10);
    const marked = scoreProject(column({ Ү5: 1, Ү7: "Х", Ү8: "Х" }));
    expect(marked.coverage).toBeCloseTo(3 / 30, 10);
    expect(marked.applicableCount).toBe(12);
  });

  it("keeps an indicator blank, not Х, while one of its rules only lacks data", () => {
    const index = scoreProject([
      { ruleId: "contract-before-tender-opening", indicatorScore: null, notApplicable: true },
      { ruleId: "funding-before-contract", indicatorScore: null, notApplicable: false },
      { ruleId: "contract-soon-after-notice", indicatorScore: null, notApplicable: true },
    ]);
    expect(indicatorOf(index, "Ү12")).toMatchObject({ score: null, notApplicable: false });
    expect(index.applicableCount).toBe(14);
  });

  it("withholds the number below the coverage floor and still lists the indicators", () => {
    expect(MIN_INDEX_COVERAGE).toBe(0.5);
    // 16 of 34 is under half; 17 of 34 is exactly half and shows.
    const under = scoreProject(column({ Ү1: 0, Ү3: 0, Ү5: 1, Ү11: 0, Ү4: 0, Ү6: 0 }));
    expect(under.coverage).toBeCloseTo(16 / 34, 10);
    expect(under).toMatchObject({ value: null, level: null, suppressed: "low_coverage" });
    expect(indicatorOf(under, "Ү5")!.score).toBe(1);
    const half = scoreProject(column({ Ү1: 0, Ү3: 0, Ү5: 1, Ү11: 0, Ү12: 0, Ү4: 0 }));
    expect(half.coverage).toBeCloseTo(17 / 34, 10);
    expect(half.suppressed).toBeNull();
  });

  it("withholds a number that rests on fewer than three indicators, whatever the coverage", () => {
    // A tender looked for and not found: Ү1 fires, everything after is Х, and
    // Ү1 is half of the applicable weight (Ү2 is the other half).
    const cells = Object.fromEntries(CORE_INDICATORS.map((i) => [i.code, i.code === "Ү1" ? 1 : ("Х" as const)]));
    const broken = scoreProject(column(cells));
    expect(broken.coverage).toBe(0.5);
    expect(broken).toMatchObject({ value: null, level: null, coveredCount: 1, suppressed: "too_few_indicators" });
    expect(MIN_INDEX_INDICATORS).toBe(3);
  });

  it("has no value when nothing is computable", () => {
    expect(scoreProject([])).toMatchObject({ value: null, level: null, coverage: 0, coveredCount: 0, suppressed: "low_coverage" });
    expect(scoreProject(column(Object.fromEntries(CORE_INDICATORS.map((i) => [i.code, "Х" as const]))))).toMatchObject({
      value: null,
      coverage: 0,
      applicableCount: 1, // Ү2 has no rule to mark it
    });
  });

  it("lifts a low value to «Өндөр» when a critical indicator scores 1", () => {
    const clear = everything(0).filter((s) => s.ruleId !== "supplier-blacklisted");
    const lifted = scoreProject([...clear, { ruleId: "supplier-blacklisted", indicatorScore: 1 }]);
    expect(lifted.criticalFired.map((i) => i.entry.code)).toEqual(["Ү11"]);
    expect(lifted.liftedByCritical).toBe(true);
    expect(lifted.level?.key).toBe("HIGH");
    expect(lifted.value).toBeLessThan(40);
  });

  it("keeps the critical level where coverage is too thin for a number", () => {
    const thin = scoreProject([{ ruleId: "supplier-blacklisted", indicatorScore: 1 }]);
    expect(thin.value).toBeNull();
    expect(thin.level?.key).toBe("HIGH");
    expect(thin.liftedByCritical).toBe(true);
  });

  it("does not lower a level the value already put above «Өндөр»", () => {
    const high = scoreProject(everything(1));
    expect(high.level?.key).toBe("VERY_HIGH");
    expect(high.liftedByCritical).toBe(false);
  });

  it("groups the indicators by the five stages, each once", () => {
    const index = scoreProject([]);
    expect(index.stages.map((s) => s.indicators.length)).toEqual([2, 2, 8, 1, 1]);
    expect(index.stages.flatMap((s) => s.indicators)).toHaveLength(14);
  });
});
