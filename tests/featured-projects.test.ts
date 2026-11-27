import { describe, expect, it } from "vitest";
import { featuredProjects } from "@/lib/featured-projects";

const F = "FOUND" as const;
const project = (id: string, amountMnt: string | null, steps: (typeof F | "NOT_SEARCHED" | "SEARCHED_NOT_FOUND" | null)[] = [F, F, F, F]) => ({
  id,
  steps,
  headline: { amountMnt },
});

describe("featuredProjects", () => {
  const all = [
    project("BZD-2026-001", "500"),
    project("BZD-2026-002", "9000000000000000000000", [F, F, "SEARCHED_NOT_FOUND", null]),
    project("BZD-2026-003", "700", [F, "NOT_SEARCHED", "NOT_SEARCHED", "NOT_SEARCHED"]),
    project("BZD-2026-004", null),
    project("BZD-2026-005", "700"),
    project("BZD-2026-006", "100", [F, F, F, "NOT_SEARCHED"]),
  ];
  const ids = (view: Parameters<typeof featuredProjects>[1], limit?: number) => featuredProjects(all, view, limit).map((p) => p.id);

  it("ranks by amount, beyond what a number holds, ties by project number", () => {
    expect(ids("budget")).toEqual(["BZD-2026-002", "BZD-2026-003", "BZD-2026-005"]);
  });

  it("keeps only projects with a contract found", () => {
    expect(ids("contracted")).toEqual(["BZD-2026-005", "BZD-2026-001", "BZD-2026-006"]);
  });

  it("keeps only projects with a step that has no data", () => {
    expect(ids("incomplete")).toEqual(["BZD-2026-002", "BZD-2026-003", "BZD-2026-006"]);
  });

  it("never picks a project with no known amount", () => {
    expect(ids("budget", 10)).not.toContain("BZD-2026-004");
  });

  it("returns nothing when no project fits", () => {
    expect(featuredProjects([project("BZD-2026-001", "1", [F, F, null, null])], "contracted")).toEqual([]);
  });
});
