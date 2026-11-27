import { describe, expect, it } from "vitest";
import { groupChanges } from "@/lib/data/changes";
import { type Snapshot, diffSnapshots } from "@/lib/import/changes";

const day = (text: string) => new Date(text);

const project = (id: string, name = `Төсөл ${id}`) => ({ id, name, districtCode: "BZD" });

const contract = (over: Partial<Snapshot["contracts"][number]> = {}): Snapshot["contracts"][number] => ({
  projectId: "P1",
  tenderId: "T1",
  supplierRegister: "1234567",
  supplierName: "Барилга ХХК",
  amountMnt: 100n,
  handedOverAt: null,
  ...over,
});

const line = (over: Partial<Snapshot["budgetLines"][number]> = {}): Snapshot["budgetLines"][number] => ({
  projectId: "P1",
  kind: "APPROVED",
  amountScope: "TOTAL_COST",
  budgetLevel: "DISTRICT",
  resolutionNo: "А/01",
  decidedAt: day("2025-12-18"),
  amountMnt: 500n,
  ...over,
});

const signal = (status: Snapshot["signals"][number]["status"], over: Partial<Snapshot["signals"][number]> = {}) => ({
  projectId: "P1",
  ruleId: "possibly-overdue",
  ruleVersion: 2,
  status,
  ...over,
});

const snap = (over: Partial<Snapshot> = {}): Snapshot => ({
  projects: [project("P1")],
  budgetLines: [],
  tenders: [],
  contracts: [],
  progressReports: [],
  signals: [],
  riskIndexes: [],
  ...over,
});

const index = (level: string | null, fingerprint = "rules-1", projectId = "P1") => ({ projectId, level, fingerprint });

const kinds = (before: Snapshot, after: Snapshot) => diffSnapshots(before, after).map((c) => [c.kind, c.projectId, c.ref]);

describe("diffSnapshots", () => {
  it("finds nothing between two identical imports", () => {
    const same = snap({
      budgetLines: [line()],
      tenders: [{ id: "T1", projectId: "P1", tenderCode: "ХА-1" }],
      contracts: [contract()],
      progressReports: [{ projectId: "P1", reportDate: day("2026-10-31") }],
      signals: [signal("FIRED")],
    });
    expect(diffSnapshots(same, structuredClone(same))).toEqual([]);
  });

  it("lists a contract that appeared, with its supplier and amount", () => {
    expect(diffSnapshots(snap(), snap({ contracts: [contract()] }))).toEqual([
      { kind: "CONTRACT_ADDED", projectId: "P1", projectName: "Төсөл P1", districtCode: "BZD", ref: "Барилга ХХК", amountMnt: 100n },
    ]);
  });

  it("lists a signal that fired, and one that stopped firing", () => {
    expect(kinds(snap({ signals: [signal("NOT_FIRED")] }), snap({ signals: [signal("FIRED")] }))).toEqual([
      ["SIGNAL_FIRED", "P1", "possibly-overdue"],
    ]);
    expect(kinds(snap({ signals: [signal("FIRED")] }), snap({ signals: [signal("NOT_COMPUTABLE")] }))).toEqual([
      ["SIGNAL_CLEARED", "P1", "possibly-overdue"],
    ]);
    expect(kinds(snap({ signals: [signal("NOT_FIRED")] }), snap({ signals: [signal("NOT_COMPUTABLE")] }))).toEqual([]);
  });

  it("does not report a signal whose rule is new or was rewritten", () => {
    expect(kinds(snap(), snap({ signals: [signal("FIRED")] }))).toEqual([]);
    expect(kinds(snap({ signals: [signal("NOT_FIRED", { ruleVersion: 1 })] }), snap({ signals: [signal("FIRED")] }))).toEqual([]);
  });

  it("lists a risk level that moved, in either direction, and one that appeared or was withheld", () => {
    const moved = (from: string | null, to: string | null) =>
      kinds(snap({ riskIndexes: [index(from)] }), snap({ riskIndexes: [index(to)] }));
    expect(moved("MEDIUM", "HIGH")).toEqual([["RISK_LEVEL_CHANGED", "P1", "MEDIUM>HIGH"]]);
    expect(moved("HIGH", "LOW")).toEqual([["RISK_LEVEL_CHANGED", "P1", "HIGH>LOW"]]);
    expect(moved(null, "LOW")).toEqual([["RISK_LEVEL_CHANGED", "P1", "NONE>LOW"]]);
    expect(moved("LOW", null)).toEqual([["RISK_LEVEL_CHANGED", "P1", "LOW>NONE"]]);
    expect(moved("HIGH", "HIGH")).toEqual([]);
    expect(moved(null, null)).toEqual([]);
  });

  it("does not report a level the rules moved, or one with nothing stored to compare with", () => {
    // New indicators, weights or bands change the fingerprint: every level may move with the data unchanged.
    expect(kinds(snap({ riskIndexes: [index("MEDIUM", "rules-1")] }), snap({ riskIndexes: [index("HIGH", "rules-2")] }))).toEqual([]);
    // The previous import predates the stored index.
    expect(kinds(snap(), snap({ riskIndexes: [index("HIGH")] }))).toEqual([]);
    // A new project is one entry; its level is not listed beside it.
    const added = snap({ projects: [project("P1"), project("P2")], riskIndexes: [index("HIGH", "rules-1", "P2")] });
    expect(kinds(snap(), added)).toEqual([["PROJECT_ADDED", "P2", null]]);
  });

  it("lists a new project once, without its rows, and a removed one", () => {
    const after = snap({
      projects: [project("P2")],
      budgetLines: [line({ projectId: "P2" })],
      contracts: [contract({ projectId: "P2" })],
      signals: [signal("FIRED", { projectId: "P2" })],
    });
    expect(kinds(snap({ contracts: [contract()] }), after)).toEqual([
      ["PROJECT_ADDED", "P2", null],
      ["PROJECT_REMOVED", "P1", null],
    ]);
  });

  it("lists new budget lines, tenders and reports of a project that was there", () => {
    const before = snap({ budgetLines: [line()], progressReports: [{ projectId: "P1", reportDate: day("2026-09-30") }] });
    const after = snap({
      budgetLines: [line(), line({ kind: "AMENDED", resolutionNo: "А/77", decidedAt: day("2026-06-01"), amountMnt: 650n })],
      tenders: [
        { id: "T1", projectId: "P1", tenderCode: "ХА-1" },
        { id: "T2", projectId: "P1", tenderCode: null },
      ],
      progressReports: [
        { projectId: "P1", reportDate: day("2026-09-30") },
        { projectId: "P1", reportDate: day("2026-10-31") },
      ],
    });
    const changes = diffSnapshots(before, after);
    expect(changes.map((c) => [c.kind, c.ref])).toEqual([
      ["BUDGET_LINE_ADDED", "А/77"],
      ["TENDER_ADDED", "ХА-1"],
      ["TENDER_ADDED", "T2"],
      ["PROGRESS_REPORT_ADDED", "2026-10-31"],
    ]);
    expect(changes[0]!.amountMnt).toBe(650n);
  });

  it("does not call a corrected amount or a respelled supplier name a new row", () => {
    const before = snap({ budgetLines: [line()], contracts: [contract({ supplierRegister: null, supplierName: "Барилга  ххк" })] });
    const after = snap({
      budgetLines: [line({ amountMnt: 501n })],
      contracts: [contract({ supplierRegister: null, supplierName: "БАРИЛГА ХХК", amountMnt: 101n })],
    });
    expect(diffSnapshots(before, after)).toEqual([]);
  });

  it("counts rows that say the same thing: a second contract with the same supplier is new", () => {
    expect(kinds(snap({ contracts: [contract()] }), snap({ contracts: [contract(), contract({ amountMnt: 40n })] }))).toEqual([
      ["CONTRACT_ADDED", "P1", "Барилга ХХК"],
    ]);
  });

  it("lists a handover date recorded on a contract that was there, not on a new one", () => {
    const handed = contract({ handedOverAt: day("2026-11-01") });
    expect(kinds(snap({ contracts: [contract()] }), snap({ contracts: [handed] }))).toEqual([["CONTRACT_HANDED_OVER", "P1", "Барилга ХХК"]]);
    expect(kinds(snap(), snap({ contracts: [handed] }))).toEqual([["CONTRACT_ADDED", "P1", "Барилга ХХК"]]);
    expect(kinds(snap({ contracts: [handed] }), snap({ contracts: [handed] }))).toEqual([]);
  });
});

describe("groupChanges", () => {
  const row = (id: number, importedAt: string, projectId: string, kind: "CONTRACT_ADDED" | "SIGNAL_FIRED") => ({
    id,
    importedAt: new Date(importedAt),
    asOfDate: day(importedAt.slice(0, 10)),
    kind,
    projectId,
    projectName: `Төсөл ${projectId}`,
    districtCode: "BZD",
    ref: null,
    amountMnt: null,
  });

  it("groups by import, newest first, then by project, and links only projects that still exist", () => {
    const groups = groupChanges({
      changes: [
        row(3, "2026-11-20T03:00:00Z", "P1", "CONTRACT_ADDED"),
        row(4, "2026-11-20T03:00:00Z", "P2", "CONTRACT_ADDED"),
        row(5, "2026-11-20T03:00:00Z", "P1", "SIGNAL_FIRED"),
        row(1, "2026-11-10T03:00:00Z", "P1", "SIGNAL_FIRED"),
      ],
      projects: [{ id: "P1", slug: "p1" }],
    });
    expect(groups.map((g) => [g.importedAt.toISOString().slice(0, 10), g.count])).toEqual([
      ["2026-11-20", 3],
      ["2026-11-10", 1],
    ]);
    expect(groups[0]!.projects.map((p) => [p.id, p.slug, p.lines.map((l) => l.kind)])).toEqual([
      ["P1", "p1", ["CONTRACT_ADDED", "SIGNAL_FIRED"]],
      ["P2", null, ["CONTRACT_ADDED"]],
    ]);
  });
});
