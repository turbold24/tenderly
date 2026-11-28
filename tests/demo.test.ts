import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DEMO_EXIT, generateDemoRows, runDemoCli } from "@/lib/demo/cli";
import { DEMO_COMPANY_WORD, DEMO_SOUMS, DEMO_SOURCE_HOST, demoProjectCount, generateDistrict } from "@/lib/demo/generate";
import { isDemoProjectId, isDemoSourceDir } from "@/lib/demo/source";
import { AIMAGS, DISTRICTS, UNITS, districtFromProjectId } from "@/lib/districts";
import { soumsFromName } from "@/lib/soum";
import { EXIT, runImportCli } from "@/lib/import/cli";
import { readDatasetDir, validateDatasetDir } from "@/lib/import/read";
import { checkDatasetSafety, checkRunSafety, isDemoDir } from "@/lib/import/safety";
import { EXAMPLE_PREFIX, TABLE_NAMES } from "@/lib/import/tables";
import { khoroosFromName } from "@/lib/khoroo";
import { PROJECT_CATEGORIES, categoryFromName } from "@/lib/project-category";

/** The real dataset in the repository: Bayanzurkh only. */
const BASE = "data/sheets";
const io = { out: () => {}, err: () => {} };

let root: string;
let out: string;

beforeAll(async () => {
  root = await mkdtemp(path.join(tmpdir(), "tenderly-demo-"));
  out = path.join(root, "demo");
  expect(await runDemoCli([`--base=${BASE}`, `--out=${out}`], io)).toBe(DEMO_EXIT.ok);
});

afterAll(async () => {
  await rm(root, { recursive: true, force: true });
});

describe("pnpm run demo", () => {
  it("writes a dataset the importer accepts, with projects in all nine districts and all 21 aimags", async () => {
    const result = await validateDatasetDir(out);
    if (!result.ok) throw new Error(result.issues.map((i) => `${i.file}:${i.row} ${i.field} ${i.message}`).join("\n"));
    const districts = new Set(result.dataset.projects.map((p) => p.districtCode));
    expect([...districts].sort()).toEqual(UNITS.map((u) => u.code).sort());
  });

  it("copies every real row through unchanged and invents none for a district that has real data", async () => {
    const [base, demo] = await Promise.all([readDatasetDir(BASE), readDatasetDir(out)]);
    if (!base.raw || !demo.raw) throw new Error("unreadable dataset");
    for (const table of TABLE_NAMES) {
      const real = base.raw[table].rows.map((r) => r.cells);
      expect(demo.raw[table].rows.slice(0, real.length).map((r) => r.cells)).toEqual(real);
    }
    const invented = demo.raw.projects.rows.map((r) => r.cells.project_id!).filter(isDemoProjectId);
    expect(invented.length).toBeGreaterThan(600);
    expect(invented.some((id) => districtFromProjectId(id)?.code === "BZD")).toBe(false);
    const realIds = base.raw.projects.rows.map((r) => r.cells.project_id!);
    expect(realIds.some(isDemoProjectId)).toBe(false);
  });

  it("gives the same bytes on every run", async () => {
    const again = path.join(root, "copy");
    expect(await runDemoCli([`--base=${BASE}`, `--out=${again}`], io)).toBe(DEMO_EXIT.ok);
    for (const table of TABLE_NAMES) {
      const file = `${table}.csv`;
      expect(await readFile(path.join(again, file), "utf8")).toBe(await readFile(path.join(out, file), "utf8"));
    }
  });

  it("refuses to write over the real dataset", async () => {
    expect(await runDemoCli([`--base=${BASE}`, `--out=${BASE}`], io)).toBe(DEMO_EXIT.usage);
  });
});

describe("generated rows", () => {
  const rows = generateDemoRows(new Set(["BZD"]));

  it("puts a project in every khoroo of every generated district and in every listed soum of every aimag, across the categories", () => {
    for (const district of DISTRICTS.filter((d) => d.code !== "BZD")) {
      const names = generateDistrict(district, 0).projects.map((p) => p.project_name!);
      expect(names).toHaveLength(demoProjectCount(district));
      const khoroos = new Set(names.flatMap((name) => khoroosFromName(name, district.khorooCount)));
      expect(khoroos.size).toBe(district.khorooCount);
    }
    for (const aimag of AIMAGS) {
      const generated = generateDistrict(aimag, 0);
      const names = generated.projects.map((p) => p.project_name!);
      expect(names.length).toBeGreaterThanOrEqual(12);
      expect(names.length).toBeLessThanOrEqual(20);
      // Every project names the aimag and one of its listed soums; none mentions the capital or a khoroo.
      const listed = DEMO_SOUMS[aimag.code]!;
      expect(listed.length).toBeGreaterThan(0);
      expect(new Set(names.flatMap(soumsFromName))).toEqual(new Set(listed.slice(0, names.length)));
      for (const name of names) {
        expect(name).toContain(`${aimag.name} аймаг`);
        expect(name).not.toMatch(/Улаанбаатар|хороо/i);
      }
      const levels = new Set(generated.budget_lines.map((b) => b.budget_level));
      expect([...levels].every((l) => ["AIMAG", "SOUM", "STATE"].includes(l!))).toBe(true);
      expect(generated.tenders.every((t) => t.procuring_entity!.includes("аймгийн"))).toBe(true);
    }
    const categories = new Set(rows.projects.map((p) => categoryFromName(p.project_name!)));
    expect(categories.size).toBe(PROJECT_CATEGORIES.length);
  });

  it("names no real company: every supplier carries the demo word and a register the organizer's data does not use", async () => {
    const real = new Set((await readFile("data/organizer/participation.json", "utf8")).match(/\b\d{7}\b/g));
    const suppliers = [...rows.bids, ...rows.contracts, ...rows.blacklist];
    expect(suppliers.length).toBeGreaterThan(0);
    for (const row of suppliers) {
      expect(row.supplier_name).toContain(DEMO_COMPANY_WORD);
      expect(row.supplier_register).toMatch(/^9\d{6}$/);
      expect(real.has(row.supplier_register!)).toBe(false);
    }
  });

  it("links no real document and carries no sample marker", () => {
    for (const doc of rows.source_documents) expect(new URL(doc.url!).hostname).toBe(DEMO_SOURCE_HOST);
    const names = [...rows.projects.map((p) => p.project_name!), ...rows.bids.map((b) => b.supplier_name!)];
    expect(names.some((name) => name.startsWith(EXAMPLE_PREFIX))).toBe(false);
  });

  it("covers the states the pages show", () => {
    const statuses = new Set(rows.tenders.map((t) => t.status));
    expect([...statuses].sort()).toEqual(["AWARDED", "CANCELLED", "OPEN"]);
    expect(rows.tenders.some((t) => t.retender_of !== "")).toBe(true);
    expect(rows.contracts.some((c) => c.extended_end_date !== "")).toBe(true);
    expect(rows.contracts.some((c) => c.handed_over_at !== "")).toBe(true);
    expect(rows.complaints.length).toBeGreaterThan(0);
    expect(rows.blacklist).toHaveLength(UNITS.length - 1);
  });
});

describe("demo data and production", () => {
  it("is refused in production without --allow-demo, by directory name or by marker file", async () => {
    const check = (dir: string, allowDemo: boolean) => checkRunSafety({ nodeEnv: "production", dir, allowProduction: true, allowDemo });
    expect(isDemoDir(out)).toBe(true);
    expect(check(out, false)).toMatch(/demo dataset/);
    expect(check(out, true)).toBeNull();
    // Under another name the marker file still gives it away; its parent is not one.
    expect(check(path.join(root, "copy"), false)).toMatch(/demo dataset/);
    expect(isDemoDir(root)).toBe(false);
    expect(check("some/where/demo", false)).toMatch(/demo dataset/);
    expect(check(BASE, false)).toBeNull();
    expect(checkRunSafety({ nodeEnv: "development", dir: out, allowProduction: false })).toBeNull();
  });

  it("stops the import command before it reads the database", async () => {
    const errors: string[] = [];
    const code = await runImportCli([out, "--allow-production"], { NODE_ENV: "production" }, { out: () => {}, err: (l) => errors.push(l) });
    expect(code).toBe(EXIT.refused);
    expect(errors.join(" ")).toMatch(/--allow-demo/);
  });

  it("passes the sample-data check, which the staging sync runs with NODE_ENV=production", async () => {
    const result = await validateDatasetDir(out);
    if (!result.ok) throw new Error("demo dataset invalid");
    expect(checkDatasetSafety("production", result.dataset)).toBeNull();
  });
});

describe("demo markers the site reads", () => {
  it("knows a demo import by its directory and an invented project by its ID", () => {
    expect(isDemoSourceDir("../../_temp/demo")).toBe(true);
    expect(isDemoSourceDir("demo")).toBe(true);
    expect(isDemoSourceDir("../../_temp/sheets")).toBe(false);
    expect(isDemoSourceDir("data/demo-old")).toBe(false);
    expect(isDemoProjectId("SBD-2026-D001")).toBe(true);
    expect(isDemoProjectId("BZD-2026-001")).toBe(false);
  });
});
