import { describe, expect, it } from "vitest";
import { type ClusterRow, HUB_MIN, buildSignalClusters } from "@/lib/data/signal-clusters";
import { RULE_TITLES } from "@/lib/signals/messages";

type Status = ClusterRow["signals"][number]["status"];

const CATEGORY = { "tender-unverified": "DATA_GAP", "possibly-overdue": "DATA_GAP" } as Record<string, "DATA_GAP">;

/** A project row: a rule id is FIRED, and "rule:STATUS" gives another status. */
const row = (n: number, ...signals: string[]): ClusterRow => ({
  id: `P-${n}`,
  slug: `p-${n}`,
  name: `Project ${n}`,
  signals: signals.map((s) => {
    const [ruleId, status = "FIRED"] = s.split(":") as [string, Status?];
    return { ruleId, category: CATEGORY[ruleId] ?? "ATTENTION", status };
  }),
});

const linksOf = (clusters: ReturnType<typeof buildSignalClusters>, n: number) =>
  clusters.links.filter((l) => l.source === `p:P-${n}`).map((l) => l.target);

describe("buildSignalClusters", () => {
  it("links a project to each rule that fired on it", () => {
    const clusters = buildSignalClusters([row(1, "single-bidder", "non-open-method"), row(2, "single-bidder")]);

    expect(clusters.projects.map((p) => p.id)).toEqual(["p:P-1", "p:P-2"]);
    expect(linksOf(clusters, 1)).toEqual(["r:single-bidder", "r:non-open-method"]);
    expect(linksOf(clusters, 2)).toEqual(["r:single-bidder"]);
    expect(clusters.links.every((l) => l.drawn)).toBe(true);
    expect(clusters.projects[0]).toMatchObject({ kind: "project", slug: "p-1", name: "Project 1", loose: false });
  });

  it("makes no link for a signal that is not fired, and counts the projects left out", () => {
    const clusters = buildSignalClusters([
      row(1, "single-bidder", "non-open-method:NOT_FIRED", "year-end-tender:NOT_COMPUTABLE"),
      row(2, "single-bidder:NOT_FIRED"),
      row(3, "single-bidder:NOT_COMPUTABLE"),
      row(4),
    ]);

    expect(clusters.projects.map((p) => p.id)).toEqual(["p:P-1"]);
    expect(clusters.rules.map((r) => r.ruleId)).toEqual(["single-bidder"]);
    expect(clusters.links).toEqual([{ source: "p:P-1", target: "r:single-bidder", drawn: true }]);
    expect(clusters.withoutFired).toBe(3);
  });

  it("names a rule by its title and keeps its category", () => {
    const clusters = buildSignalClusters([row(1, "tender-unverified", "single-bidder", "a-rule-without-a-title")]);
    const rule = (id: string) => clusters.rules.find((r) => r.ruleId === id)!;

    expect(rule("tender-unverified")).toMatchObject({ id: "r:tender-unverified", kind: "rule", name: RULE_TITLES["tender-unverified"], category: "DATA_GAP" });
    expect(rule("single-bidder").category).toBe("ATTENTION");
    expect(rule("a-rule-without-a-title").name).toBe("a-rule-without-a-title");
    expect(clusters.projects[0]!.fired).toEqual({ ATTENTION: 2, DATA_GAP: 1 });
  });

  it("orders the rules by how many projects they fired on", () => {
    const clusters = buildSignalClusters([row(1, "year-end-tender", "single-bidder"), row(2, "single-bidder", "non-open-method"), row(3, "single-bidder")]);

    expect(clusters.rules.map((r) => [r.ruleId, r.projectCount])).toEqual([
      ["single-bidder", 3],
      ["non-open-method", 1],
      ["year-end-tender", 1],
    ]);
  });

  it("counts a rule once for a project, even when the rows repeat it", () => {
    const clusters = buildSignalClusters([row(1, "single-bidder", "single-bidder")]);

    expect(clusters.links).toHaveLength(1);
    expect(clusters.rules[0]!.projectCount).toBe(1);
  });

  it("does not draw the links of a rule that fired on most projects", () => {
    const rows = Array.from({ length: 10 }, (_, i) => row(i + 1, "tender-unverified", ...(i < 3 ? ["single-bidder"] : [])));
    const clusters = buildSignalClusters([...rows, row(11, "single-bidder")]);
    const hub = clusters.rules.find((r) => r.ruleId === "tender-unverified")!;

    expect(hub).toMatchObject({ hub: true, projectCount: 10 });
    expect(clusters.rules.find((r) => r.ruleId === "single-bidder")!.hub).toBe(false);
    // The hub's links are kept, so its projects can still be found; they are only not drawn.
    expect(clusters.links.filter((l) => l.target === hub.id)).toHaveLength(10);
    expect(clusters.links.filter((l) => l.target === hub.id).some((l) => l.drawn)).toBe(false);
    expect(clusters.links.filter((l) => l.target === "r:single-bidder").every((l) => l.drawn)).toBe(true);
    // A project with no other signal has no drawn line.
    expect(clusters.projects.filter((p) => p.loose).map((p) => p.id)).toEqual(["p:P-4", "p:P-5", "p:P-6", "p:P-7", "p:P-8", "p:P-9", "p:P-10"]);
  });

  it("keeps the links of a common rule in a small graph, and of a rule on half the projects", () => {
    const few = buildSignalClusters(Array.from({ length: HUB_MIN - 1 }, (_, i) => row(i + 1, "tender-unverified")));
    expect(few.rules[0]).toMatchObject({ hub: false, projectCount: HUB_MIN - 1 });

    const half = buildSignalClusters(Array.from({ length: 20 }, (_, i) => row(i + 1, i < 10 ? "tender-unverified" : "single-bidder")));
    expect(half.rules.map((r) => r.hub)).toEqual([false, false]);
  });

  it("counts the projects that share two or more rules with another project", () => {
    const clusters = buildSignalClusters([
      row(1, "single-bidder", "non-open-method", "year-end-tender"),
      row(2, "single-bidder", "non-open-method"),
      // One rule in common with the others is not a shared pattern.
      row(3, "single-bidder", "short-bidding-window"),
      row(4, "year-end-tender"),
    ]);

    expect(clusters.sharing).toBe(2);
  });

  it("returns an empty graph for no rows", () => {
    expect(buildSignalClusters([])).toEqual({ projects: [], rules: [], links: [], withoutFired: 0, sharing: 0 });
  });
});
