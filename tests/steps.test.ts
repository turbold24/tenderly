import { describe, expect, it } from "vitest";
import { stepCounts } from "@/lib/steps";

describe("stepCounts", () => {
  it("counts, per step, the projects with data at it", () => {
    const counts = stepCounts([
      { steps: ["FOUND", "FOUND", "FOUND", "FOUND"] },
      { steps: ["FOUND", "FOUND", "SEARCHED_NOT_FOUND", null] },
      { steps: ["FOUND", "NOT_SEARCHED", "NOT_SEARCHED", "NOT_SEARCHED"] },
      { steps: [null, null, null, null] },
    ]);
    expect(counts).toEqual([3, 2, 1, 1]);
  });

  it("gives a zero for every step when there are no projects", () => {
    expect(stepCounts([])).toEqual([0, 0, 0, 0]);
  });
});
