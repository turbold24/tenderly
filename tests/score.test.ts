import { describe, expect, it } from "vitest";
import { INDICATOR_CATALOGUE, LIVE_INDICATORS, familyCounts } from "@/lib/signals/catalogue";
import { CATEGORY_WEIGHTS, MIN_INDEX_COVERAGE, RISK_LEVELS } from "@/lib/signals/config";
import { RULES } from "@/lib/signals/rules";
import { type ScoredSignal, levelOf, scoreProject } from "@/lib/signals/score";

/** Every live indicator decided at `score`, so coverage is always 100%. */
function everything(score: number | null): ScoredSignal[] {
  return LIVE_INDICATORS.flatMap((e) => e.ruleIds.map((ruleId) => ({ ruleId, indicatorScore: score })));
}

describe("indicator catalogue", () => {
  it("holds the workbook's 55 indicators, with the category counts of its methodology sheet", () => {
    expect(INDICATOR_CATALOGUE).toHaveLength(55);
    expect(Object.fromEntries(Object.keys(CATEGORY_WEIGHTS).map((f) => [f, familyCounts(f as "A").total]))).toEqual({
      A: 15,
      B: 3,
      C: 8,
      D: 14,
      E: 4,
      F: 2,
      G: 9,
    });
    expect(Object.values(CATEGORY_WEIGHTS).reduce((a, b) => a + b, 0)).toBe(100);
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

  it("is 0 when nothing fired and 100 when everything did", () => {
    expect(scoreProject(everything(0))).toMatchObject({ value: 0, coverage: 1, suppressed: null });
    expect(scoreProject(everything(1))).toMatchObject({ value: 100, suppressed: null });
    expect(scoreProject(everything(0.5)).value).toBe(50);
  });

  it("weights an indicator inside its category and a category inside the index", () => {
    // One category covered: the index is that category's score, whatever its weight.
    const single = scoreProject([{ ruleId: "single-bidder", indicatorScore: 1 }]);
    expect(single.families.find((f) => f.family === "C")!.score).toBe(1);
    expect(single.families.find((f) => f.family === "A")!.score).toBeNull();

    // C holds C1.1 (weight 3, scored 1), C1.3 and C1.4 (weight 2, scored 0):
    // 3 / (3 + 2 + 2) = 3/7.
    const c = scoreProject([
      { ruleId: "single-bidder", indicatorScore: 1 },
      { ruleId: "winner-not-lowest-bid", indicatorScore: 0 },
      { ruleId: "most-bidders-eliminated", indicatorScore: 0 },
    ]);
    expect(c.families.find((f) => f.family === "C")!.score).toBeCloseTo(3 / 7, 10);
  });

  it("counts an indicator once when two rules score it, on the worse of them", () => {
    const both = scoreProject([
      { ruleId: "contract-before-tender-opening", indicatorScore: 0 },
      { ruleId: "funding-before-contract", indicatorScore: 1 },
    ]);
    const a43 = both.families.find((f) => f.family === "A")!.indicators.find((i) => i.entry.code === "A4.3")!;
    expect(a43.score).toBe(1);
    expect(both.coveredCount).toBe(1);
    expect(both.families.find((f) => f.family === "A")!.score).toBe(1);
  });

  it("leaves an indicator no rule could decide out of both the maths and the coverage", () => {
    const index = scoreProject([
      { ruleId: "single-bidder", indicatorScore: 1 },
      { ruleId: "winner-not-lowest-bid", indicatorScore: null },
    ]);
    expect(index.coveredCount).toBe(1);
    expect(index.families.find((f) => f.family === "C")!.covered).toBe(1);
    expect(index.families.find((f) => f.family === "C")!.score).toBe(1);
  });

  it("measures coverage against the indicators a rule can score, and names the workbook's total", () => {
    const index = scoreProject(everything(0));
    expect(index.coveredCount).toBe(LIVE_INDICATORS.length);
    expect(index.liveCount).toBe(LIVE_INDICATORS.length);
    expect(index.workbookCount).toBe(55);
    expect(index.coverage).toBe(1);
  });

  it("shows no value below the coverage floor, but still scores the indicators", () => {
    const thin = scoreProject([{ ruleId: "single-bidder", indicatorScore: 1 }]);
    expect(thin.coverage).toBeLessThan(MIN_INDEX_COVERAGE);
    expect(thin.value).toBeNull();
    expect(thin.suppressed).toBe("low_coverage");
    expect(thin.families.find((f) => f.family === "C")!.score).toBe(1);
  });

  it("shows no value when nothing at all could be decided", () => {
    expect(scoreProject(everything(null))).toMatchObject({ value: null, coverage: 0, suppressed: "low_coverage" });
    expect(scoreProject([])).toMatchObject({ value: null, level: null, coveredCount: 0 });
  });

  it("lifts the level to at least Өндөр when a critical indicator scores 1", () => {
    // Two of the six are live; the rest need a blacklist, a court record or
    // registry ownership data (catalogue.ts).
    expect(INDICATOR_CATALOGUE.filter((e) => e.critical && e.state === "live").map((e) => e.code)).toEqual([
      "A4.2",
      "D1.1",
    ]);

    // Everything else clear, one critical indicator fired: the value stays
    // low, the level does not.
    const clear = everything(0).filter((s) => s.ruleId !== "contract-during-complaint");
    const lifted = scoreProject([...clear, { ruleId: "contract-during-complaint", indicatorScore: 1 }]);
    expect(lifted.criticalFired.map((i) => i.entry.code)).toEqual(["A4.2"]);
    expect(lifted.liftedByCritical).toBe(true);
    expect(lifted.level?.label).toBe("Өндөр");
    expect(lifted.value).toBeLessThan(40);
  });

  it("lifts the level even where the coverage floor withholds the number", () => {
    const thin = scoreProject([{ ruleId: "supplier-blacklisted", indicatorScore: 1 }]);
    expect(thin.value).toBeNull();
    expect(thin.suppressed).toBe("low_coverage");
    expect(thin.level?.label).toBe("Өндөр");
    expect(thin.liftedByCritical).toBe(true);
  });

  it("does not lower a level the index had already reached", () => {
    const high = scoreProject(everything(1));
    expect(high.level?.label).toBe("Маш өндөр");
    expect(high.liftedByCritical).toBe(false);
  });

  it("a critical indicator that only scores 0.5 does not lift anything", () => {
    const half = scoreProject([
      ...everything(0).filter((s) => s.ruleId !== "contract-during-complaint"),
      { ruleId: "contract-during-complaint", indicatorScore: 0.5 },
    ]);
    expect(half.criticalFired).toEqual([]);
    expect(half.liftedByCritical).toBe(false);
  });
});
