import { describe, expect, it } from "vitest";
import { GAP_TYPES, computeGaps } from "@/lib/data/gaps";
import type { GapRows } from "@/lib/data/queries";
import { GAPS } from "@/lib/labels";

type Row = GapRows[number];

const line = (amountMnt: bigint, over: Partial<Row["budgetLines"][number]> = {}): Row["budgetLines"][number] => ({
  kind: "APPROVED",
  amountScope: "TOTAL_COST",
  budgetLevel: "DISTRICT",
  amountMnt,
  decidedAt: new Date("2025-12-18"),
  verificationStatus: "VERIFIED",
  ...over,
});

const tender = (id: string, over: Partial<Row["tenders"][number]> = {}): Row["tenders"][number] => ({
  id,
  tenderCode: `CODE-${id}`,
  bidListStatus: "COMPLETE",
  verificationStatus: "VERIFIED",
  ...over,
});

/** A project with every step recorded, every row verified and nothing missing. */
const complete = (id: string, over: Partial<Row> = {}): Row => ({
  id,
  slug: id.toLowerCase(),
  name: `Төсөл ${id}`,
  districtCode: "BZD",
  tenderSearchStatus: "FOUND",
  contractSearchStatus: "FOUND",
  progressSearchStatus: "FOUND",
  budgetLines: [line(100n)],
  tenders: [tender(`${id}-T1`)],
  contracts: [{ handedOverAt: new Date("2026-09-01"), verificationStatus: "VERIFIED" }],
  progressReports: [{ verificationStatus: "VERIFIED" }],
  ...over,
});

const only = (row: Row) => computeGaps([row]).projects[0];

describe("computeGaps", () => {
  it("leaves out a project with nothing missing", () => {
    const { projects, totals } = computeGaps([complete("P-1")]);
    expect(projects).toEqual([]);
    expect(totals.projects).toBe(1);
    expect(Object.values(totals.byType).every((n) => n === 0)).toBe(true);
  });

  it("lists a step without rows with what the search recorded", () => {
    const p = only(
      complete("P-1", {
        tenders: [],
        tenderSearchStatus: "NOT_SEARCHED",
        contracts: [],
        contractSearchStatus: "SEARCHED_NOT_FOUND",
        progressReports: [],
        // FOUND with no rows left (they were REJECTED): nothing is known about a search.
        progressSearchStatus: "FOUND",
      }),
    );
    expect(p?.gaps).toEqual([
      { type: "tender", state: "NOT_SEARCHED" },
      { type: "contract", state: "SEARCHED_NOT_FOUND" },
      { type: "funding", state: null },
    ]);
    expect(p?.types).toEqual(["tender", "contract", "funding"]);
  });

  it("names the tenders whose bid list is not marked complete, by code or else by ID", () => {
    const p = only(
      complete("P-1", {
        tenders: [tender("T1"), tender("T2", { bidListStatus: "PARTIAL" }), tender("T3", { bidListStatus: "UNKNOWN", tenderCode: null })],
      }),
    );
    expect(p?.gaps).toEqual([{ type: "bidList", tenders: ["CODE-T2", "T3"] }]);
  });

  it("counts the contracts with no handover date", () => {
    const p = only(
      complete("P-1", {
        contracts: [
          { handedOverAt: null, verificationStatus: "VERIFIED" },
          { handedOverAt: new Date("2026-09-01"), verificationStatus: "VERIFIED" },
          { handedOverAt: null, verificationStatus: "VERIFIED" },
        ],
      }),
    );
    expect(p?.gaps).toEqual([{ type: "handover", contracts: 2 }]);
  });

  it("counts UNVERIFIED rows on the project and lists it for them alone", () => {
    const p = only(
      complete("P-1", {
        budgetLines: [line(100n, { verificationStatus: "UNVERIFIED" }), line(40n, { amountScope: "YEAR_ALLOCATION", verificationStatus: "UNVERIFIED" })],
        progressReports: [{ verificationStatus: "UNVERIFIED" }],
      }),
    );
    expect(p?.gaps).toEqual([]);
    expect(p?.unverified).toEqual({ budgetLines: 2, tenders: 0, contracts: 0, reports: 1 });
    expect(p?.types).toEqual(["unverified"]);
  });

  it("sorts by the effective total cost, largest first, unknown amounts last", () => {
    const missing: Partial<Row> = { contracts: [], contractSearchStatus: "NOT_SEARCHED" };
    const { projects } = computeGaps([
      complete("P-1", { ...missing, budgetLines: [line(50n)] }),
      // Two same-date lines that disagree: the budget is unresolved.
      complete("P-2", { ...missing, budgetLines: [line(900n), line(800n)] }),
      complete("P-3", { ...missing, budgetLines: [line(300n), line(70n, { kind: "AMENDED", decidedAt: new Date("2026-03-09") })] }),
      complete("P-4", { ...missing, budgetLines: [line(200n)] }),
      complete("P-5", { ...missing, budgetLines: [] }),
    ]);
    expect(projects.map((p) => [p.id, p.amountMnt])).toEqual([
      ["P-4", "200"],
      ["P-3", "70"],
      ["P-1", "50"],
      ["P-2", null],
      ["P-5", null],
    ]);
  });

  it("totals projects per type and rows per kind", () => {
    const { totals } = computeGaps([
      complete("P-1"),
      complete("P-2", { contracts: [], contractSearchStatus: "NOT_SEARCHED", tenders: [tender("A", { bidListStatus: "UNKNOWN" }), tender("B", { bidListStatus: "PARTIAL" })] }),
      complete("P-3", { contracts: [{ handedOverAt: null, verificationStatus: "UNVERIFIED" }] }),
    ]);
    expect(totals).toEqual({
      projects: 3,
      byType: { tender: 0, contract: 1, funding: 0, bidList: 1, handover: 1, unverified: 1 },
      openBidLists: { have: 2, of: 4 },
      noHandover: { have: 1, of: 2 },
    });
  });
});

describe("gap wording", () => {
  it("has a label for every type and an item for every gap a document can close", () => {
    for (const type of GAP_TYPES) expect(GAPS.types[type]).toBeTruthy();
    expect(Object.keys(GAPS.items).sort()).toEqual(GAP_TYPES.filter((t) => t !== "unverified").slice().sort());
  });

  it("never words a gap as a finding of wrongdoing, lateness or unfinished work", () => {
    const strings = (value: unknown): string[] =>
      typeof value === "string" ? [value] : value && typeof value === "object" ? Object.values(value).flatMap(strings) : [];
    for (const text of strings(GAPS)) {
      expect(text).not.toMatch(/хоцор|хоцрогд|хэтэр|дуусаагүй|гүйцээгүй|хийгээгүй|хийгдээгүй|зөрчил гарсан|авлига|луйвар|нуусан|нуун/i);
    }
  });
});
