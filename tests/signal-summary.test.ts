import { describe, expect, it } from "vitest";
import { signalSummary } from "@/lib/data/signal-summary";

const attention = (ruleId: string, basedOnUnverified = false) => ({ ruleId, category: "ATTENTION" as const, basedOnUnverified });
const gap = (ruleId: string) => ({ ruleId, category: "DATA_GAP" as const, basedOnUnverified: false });

describe("signalSummary", () => {
  it("counts the projects each rule fired on, most first, per category", () => {
    const summary = signalSummary([
      { signals: [attention("possibly-overdue"), attention("short-bidding-window", true), gap("progress-stale")] },
      { signals: [attention("short-bidding-window")] },
      { signals: [gap("progress-stale")] },
      { signals: [] },
    ]);
    expect(summary.projectCount).toBe(3);
    expect(summary.groups).toEqual([
      {
        category: "ATTENTION",
        projectCount: 2,
        rows: [
          { ruleId: "short-bidding-window", projectCount: 2, unverifiedCount: 1 },
          { ruleId: "possibly-overdue", projectCount: 1, unverifiedCount: 0 },
        ],
      },
      { category: "DATA_GAP", projectCount: 2, rows: [{ ruleId: "progress-stale", projectCount: 2, unverifiedCount: 0 }] },
    ]);
  });

  it("orders rules with the same count by rule id", () => {
    const { groups } = signalSummary([{ signals: [attention("b-rule"), attention("a-rule")] }]);
    expect(groups[0]!.rows.map((r) => r.ruleId)).toEqual(["a-rule", "b-rule"]);
  });

  it("keeps both categories, empty, when nothing fired", () => {
    expect(signalSummary([{ signals: [] }])).toEqual({
      projectCount: 0,
      groups: [
        { category: "ATTENTION", projectCount: 0, rows: [] },
        { category: "DATA_GAP", projectCount: 0, rows: [] },
      ],
    });
  });
});
