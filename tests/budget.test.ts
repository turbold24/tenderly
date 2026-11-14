import { describe, expect, it } from "vitest";
import { parseIsoDate } from "@/lib/dates";
import { type BudgetLineInput, budgetTotals, resolveBudgets } from "@/lib/budget/effective";
import { validateDataset } from "@/lib/import/validate";
import { sampleRaw } from "./helpers";

type Line = BudgetLineInput & { name: string };

function line(name: string, over: Partial<Line> = {}): Line {
  return {
    name,
    kind: "APPROVED",
    amountScope: "TOTAL_COST",
    budgetLevel: "DISTRICT",
    amountMnt: 100n,
    decidedAt: parseIsoDate("2025-12-10")!,
    verificationStatus: "VERIFIED",
    ...over,
  };
}

const on = (date: string) => parseIsoDate(date)!;

describe("effective budget", () => {
  it("uses the APPROVED line when there is no amendment", () => {
    const [r] = resolveBudgets([line("approved")]);
    expect(r).toMatchObject({ scope: "TOTAL_COST", level: "DISTRICT", conflicting: [] });
    expect(r!.selected?.name).toBe("approved");
  });

  it("uses the latest AMENDED line and never sums it with the APPROVED one", () => {
    const [r] = resolveBudgets([
      line("approved", { amountMnt: 280n }),
      line("amended-1", { kind: "AMENDED", amountMnt: 300n, decidedAt: on("2026-04-20") }),
      line("amended-0", { kind: "AMENDED", amountMnt: 290n, decidedAt: on("2026-02-01") }),
    ]);
    expect(r!.selected?.name).toBe("amended-1");
    expect(r!.lines.map((l) => l.name)).toEqual(["approved", "amended-0", "amended-1"]);
  });

  it("is unresolved when same-date amendments disagree", () => {
    const [r] = resolveBudgets([
      line("approved"),
      line("a", { kind: "AMENDED", amountMnt: 165n, decidedAt: on("2026-04-20") }),
      line("b", { kind: "AMENDED", amountMnt: 158n, decidedAt: on("2026-04-20"), verificationStatus: "UNVERIFIED" }),
    ]);
    expect(r!.selected).toBeNull();
    expect(r!.conflicting.map((l) => l.name)).toEqual(["a", "b"]);
  });

  it("is resolved when same-date lines agree, preferring the VERIFIED one as evidence", () => {
    const [r] = resolveBudgets([
      line("u", { verificationStatus: "UNVERIFIED" }),
      line("v"),
    ]);
    expect(r!.selected?.name).toBe("v");
  });

  it("ignores REJECTED lines", () => {
    const [r] = resolveBudgets([
      line("approved"),
      line("rejected", { kind: "AMENDED", amountMnt: 999n, decidedAt: on("2026-04-20"), verificationStatus: "REJECTED" }),
    ]);
    expect(r!.selected?.name).toBe("approved");
    expect(r!.lines.map((l) => l.name)).toEqual(["approved"]);
  });

  it("keeps scopes and levels apart", () => {
    const rs = resolveBudgets([
      line("year", { amountScope: "YEAR_ALLOCATION" }),
      line("capital", { budgetLevel: "CAPITAL" }),
      line("district"),
    ]);
    expect(rs.map((r) => `${r.scope}/${r.level}=${r.selected?.name}`)).toEqual([
      "TOTAL_COST/DISTRICT=district",
      "TOTAL_COST/CAPITAL=capital",
      "YEAR_ALLOCATION/DISTRICT=year",
    ]);
  });

  it("resolves the sample projects as designed", async () => {
    const result = validateDataset(await sampleRaw());
    if (!result.ok) throw new Error("sample is invalid");
    const byProject = (id: string) =>
      resolveBudgets(result.dataset.budgetLines.filter((l) => l.projectId === id).map((l) => ({
        ...l,
        amountMnt: BigInt(l.amountMnt),
        decidedAt: new Date(l.decidedAt),
      })));
    expect(byProject("SAMPLE-P001").map((r) => r.selected?.amountMnt)).toEqual([300_000_000n]);
    const p2 = byProject("SAMPLE-P002");
    expect(p2.map((r) => `${r.scope}/${r.level}`)).toEqual(["TOTAL_COST/DISTRICT", "YEAR_ALLOCATION/CAPITAL"]);
    expect(p2[0]!.selected).toBeNull(); // conflicting same-date amendments
    expect(p2[1]!.selected?.amountMnt).toBe(40_000_000n);
    // The REJECTED 520 M amendment is ignored.
    expect(byProject("SAMPLE-P003").map((r) => r.selected?.amountMnt)).toEqual([420_000_000n, 250_000_000n]);
  });
});

describe("budget totals", () => {
  it("adds one scope per level, leaves unresolved projects out and counts them", () => {
    const projects = [
      resolveBudgets([line("p1", { amountMnt: 300n })]),
      resolveBudgets([line("p2", { amountMnt: 100n, verificationStatus: "UNVERIFIED" }), line("p2-capital", { budgetLevel: "CAPITAL", amountMnt: 50n })]),
      resolveBudgets([
        line("p3-a", { kind: "AMENDED", amountMnt: 1n, decidedAt: on("2026-04-20") }),
        line("p3-b", { kind: "AMENDED", amountMnt: 2n, decidedAt: on("2026-04-20") }),
      ]),
      resolveBudgets([line("p4-year", { amountScope: "YEAR_ALLOCATION", amountMnt: 7n })]),
    ];
    expect(budgetTotals(projects, "TOTAL_COST")).toEqual([
      { level: "DISTRICT", totalMnt: 400n, projectCount: 2, unresolvedCount: 1, includesUnverified: true },
      { level: "CAPITAL", totalMnt: 50n, projectCount: 1, unresolvedCount: 0, includesUnverified: false },
    ]);
  });
});
