/**
 * Database integration tests. They run only when TEST_DATABASE_URL is set
 * (see .env.example); global-setup.ts migrates that database first.
 */
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { PrismaClient } from "@/generated/prisma/client";
import { formatIsoDate, parseIsoDate } from "@/lib/dates";
import { createPrismaClient } from "@/lib/db";
import { EXIT, runImportCli } from "@/lib/import/cli";
import { loadDataset } from "@/lib/import/load";
import { validateDatasetDir } from "@/lib/import/read";
import type { Dataset } from "@/lib/import/validate";
import { SAMPLE_DIR, TEMPLATE_DIR } from "./helpers";

const testUrl = process.env.TEST_DATABASE_URL;

describe.skipIf(!testUrl)("import into PostgreSQL", () => {
  let prisma: PrismaClient;
  let sample: Dataset;
  const asOf = parseIsoDate("2026-11-14")!;
  const env = () => ({ ...process.env, DATABASE_URL: testUrl, NODE_ENV: "test" });
  const silent = { out: () => {}, err: () => {} };

  beforeAll(async () => {
    prisma = createPrismaClient(testUrl);
    const result = await validateDatasetDir(SAMPLE_DIR);
    if (!result.ok) throw new Error("sample data is invalid");
    sample = result.dataset;
  });

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  beforeEach(async () => {
    await loadDataset(prisma, emptyDataset(), { asOfDate: asOf, sourceDir: "empty" });
  });

  async function counts() {
    return {
      adminUnits: await prisma.adminUnit.count(),
      sourceDocuments: await prisma.sourceDocument.count(),
      projects: await prisma.project.count(),
      budgetLines: await prisma.budgetLine.count(),
      tenders: await prisma.tender.count(),
      bids: await prisma.bid.count(),
      contracts: await prisma.contract.count(),
      progressReports: await prisma.progressReport.count(),
      importRuns: await prisma.importRun.count(),
    };
  }

  const SAMPLE_COUNTS = {
    adminUnits: 4,
    sourceDocuments: 16,
    projects: 3,
    budgetLines: 9,
    tenders: 3,
    bids: 5,
    contracts: 2,
    progressReports: 5,
    importRuns: 1,
  };

  it("loads every table from data/sample", async () => {
    const summary = await loadDataset(prisma, sample, { asOfDate: asOf, sourceDir: "data/sample" });
    expect(await counts()).toEqual(SAMPLE_COUNTS);
    expect(formatIsoDate(summary.importRun.asOfDate)).toBe("2026-11-14");

    const amended = await prisma.budgetLine.findFirstOrThrow({ where: { projectId: "SAMPLE-P001", kind: "AMENDED" } });
    expect(amended).toMatchObject({
      amountMnt: 300_000_000n,
      amountUnit: "THOUSAND_MNT",
      amountText: "300,000",
      originalAmountText: "300,000.0 мянган төгрөг",
      verificationStatus: "VERIFIED",
    });

    const project = await prisma.project.findUniqueOrThrow({ where: { slug: "sample-p002" } });
    expect(project).toMatchObject({ id: "SAMPLE-P002", tenderSearchStatus: "SEARCHED_NOT_FOUND", progressSearchStatus: "NOT_SEARCHED" });

    const contract = await prisma.contract.findFirstOrThrow({
      where: { projectId: "SAMPLE-P003" },
      include: { amendmentSourceDocument: true },
    });
    expect(formatIsoDate(contract.extendedEndDate!)).toBe("2026-10-15");
    expect(contract.amendmentSourceDocument?.title).toMatch(/нэмэлт өөрчлөлт/);
    expect(await prisma.progressReport.count({ where: { verificationStatus: "REJECTED" } })).toBe(1);
  });

  it("is idempotent: importing the same files twice gives the same data", async () => {
    await loadDataset(prisma, sample, { asOfDate: asOf, sourceDir: "data/sample" });
    const first = await snapshot(prisma);
    await loadDataset(prisma, sample, { asOfDate: asOf, sourceDir: "data/sample" });
    expect(await snapshot(prisma)).toEqual(first);
    expect(await prisma.importRun.count()).toBe(1);
  });

  it("keeps only the latest import run", async () => {
    await loadDataset(prisma, sample, { asOfDate: parseIsoDate("2026-11-01")!, sourceDir: "a" });
    await loadDataset(prisma, sample, { asOfDate: asOf, sourceDir: "b" });
    const runs = await prisma.importRun.findMany();
    expect(runs).toHaveLength(1);
    expect(runs[0]).toMatchObject({ sourceDir: "b" });
    expect(formatIsoDate(runs[0]!.asOfDate)).toBe("2026-11-14");
  });

  it("rolls back completely when a step inside the transaction fails", async () => {
    await loadDataset(prisma, sample, { asOfDate: asOf, sourceDir: "data/sample" });
    const before = await snapshot(prisma);

    const smaller: Dataset = { ...sample, progressReports: [] };
    await expect(
      loadDataset(prisma, smaller, {
        asOfDate: parseIsoDate("2026-12-01")!,
        sourceDir: "other",
        afterLoad: async () => {
          throw new Error("signal step failed");
        },
      }),
    ).rejects.toThrow("signal step failed");

    expect(await snapshot(prisma)).toEqual(before);
    expect(await counts()).toEqual(SAMPLE_COUNTS);
  });

  it("rolls back completely when the database rejects a row", async () => {
    await loadDataset(prisma, sample, { asOfDate: asOf, sourceDir: "data/sample" });
    const before = await snapshot(prisma);

    // Bypasses validation on purpose: a bid pointing at a tender that does not exist.
    const broken: Dataset = { ...sample, bids: [...sample.bids, { ...sample.bids[0]!, tenderId: "T999" }] };
    await expect(loadDataset(prisma, broken, { asOfDate: asOf, sourceDir: "broken" })).rejects.toThrow();

    expect(await snapshot(prisma)).toEqual(before);
  });

  describe("command line", () => {
    let tmp: string;

    beforeEach(async () => {
      tmp = await mkdtemp(path.join(os.tmpdir(), "tusviin-mur-"));
    });

    afterAll(async () => {
      if (tmp) await rm(tmp, { recursive: true, force: true });
    });

    async function copySample(name: string): Promise<string> {
      const dir = path.join(tmp, name);
      await cp(SAMPLE_DIR, dir, { recursive: true });
      return dir;
    }

    it("pnpm run import data/sample loads all tables", async () => {
      const code = await runImportCli([SAMPLE_DIR, "--as-of=2026-11-14"], env(), silent);
      expect(code).toBe(EXIT.ok);
      expect(await counts()).toEqual(SAMPLE_COUNTS);
    });

    it("writes the signals in the same import, with the UNVERIFIED flag and its sources", async () => {
      const out: string[] = [];
      const code = await runImportCli([SAMPLE_DIR, "--as-of=2026-11-14"], env(), { out: (l) => out.push(l), err: () => {} });
      expect(code).toBe(EXIT.ok);
      expect(out.at(-1)).toMatch(/signals +12 \(FIRED 4, NOT_FIRED 4, NOT_COMPUTABLE 4; based on UNVERIFIED rows 1\)/);

      const run = await prisma.importRun.findFirstOrThrow();
      const signals = await prisma.signal.findMany({ orderBy: [{ projectId: "asc" }, { ruleId: "asc" }] });
      expect(signals).toHaveLength(12);
      expect(signals.every((s) => s.computedAt.getTime() === run.ranAt.getTime())).toBe(true);

      const stale = signals.find((s) => s.projectId === "SAMPLE-P003" && s.ruleId === "progress-stale")!;
      expect(stale).toMatchObject({ status: "NOT_FIRED", basedOnUnverified: true, unverifiedSourceIds: ["SAMPLE-SRC-015"] });
      expect(stale.inputs).toMatchObject({ latestReportDate: "2026-10-31", reason: null });

      // Extended end 2026-10-15 passed, no handover: a data gap. The 2026-10-31
      // report is in the same year, so it does not prove payment after the end.
      const ended = signals.find((s) => s.projectId === "SAMPLE-P003" && s.ruleId === "possibly-overdue")!;
      expect(ended).toMatchObject({ status: "FIRED", category: "DATA_GAP", ruleVersion: 2 });
      expect(ended.inputs).toMatchObject({ contracts: [{ effectiveEndDate: "2026-10-15", fundingReportsAfterEnd: [] }] });

      const weak = signals.find((s) => s.projectId === "SAMPLE-P001" && s.ruleId === "weak-competition-near-budget")!;
      expect(weak).toMatchObject({ status: "FIRED", category: "ATTENTION", basedOnUnverified: false, unverifiedSourceIds: [] });
      expect(weak.inputs).toMatchObject({
        tenders: [{ contractAmountMnt: "298000000", tenderBudgetMnt: "300000000", ratioPercent: 99.3 }],
        evidence: [
          { table: "tenders", ref: "SAMPLE-T001", sourceDocumentId: "SAMPLE-SRC-004", verificationStatus: "VERIFIED" },
          { table: "contracts", ref: "SAMPLE-T001", sourceDocumentId: "SAMPLE-SRC-006", verificationStatus: "VERIFIED" },
        ],
      });
    });

    it("an invalid file changes nothing", async () => {
      await runImportCli([SAMPLE_DIR, "--as-of=2026-11-14"], env(), silent);
      const before = await snapshot(prisma);

      const dir = await copySample("broken");
      const file = path.join(dir, "bids.csv");
      const text = await readFile(file, "utf8");
      // Row 7 is the template's ЖИШЭЭ example (also VALID,TRUE); break sample row 8 instead.
      const winner = '0000001,ЖИШЭЭ Барилга ХХК,"298,000,000",MNT,VALID,TRUE';
      expect(text).toContain(winner);
      await writeFile(file, text.replace(winner, winner.replace("VALID,TRUE", "ELIMINATED,TRUE")));

      const err: string[] = [];
      const code = await runImportCli([dir], env(), { out: () => {}, err: (l) => err.push(l) });
      expect(code).toBe(EXIT.invalidData);
      expect(err[0]).toBe("bids.csv row 8, is_winner: a winning bid must have evaluation_status VALID (got ELIMINATED)");
      expect(await snapshot(prisma)).toEqual(before);
    });

    it("empties the site from the untouched template only with --allow-empty", async () => {
      await runImportCli([SAMPLE_DIR, "--as-of=2026-11-14"], env(), silent);
      expect(await runImportCli([TEMPLATE_DIR], env(), silent)).toBe(EXIT.refused);
      expect(await counts()).toEqual(SAMPLE_COUNTS);

      expect(await runImportCli([TEMPLATE_DIR, "--allow-empty"], env(), silent)).toBe(EXIT.ok);
      expect((await counts()).projects).toBe(0);
    });

    it("refuses sample-marked data in production even under another directory name", async () => {
      await runImportCli([SAMPLE_DIR, "--as-of=2026-11-14"], env(), silent);
      const before = await snapshot(prisma);

      const dir = await copySample("sheets");
      const code = await runImportCli([dir, "--allow-production"], { ...env(), NODE_ENV: "production" }, silent);
      expect(code).toBe(EXIT.refused);
      expect(await snapshot(prisma)).toEqual(before);
    });
  });
});

function emptyDataset(): Dataset {
  return {
    adminUnits: [],
    sourceDocuments: [],
    projects: [],
    budgetLines: [],
    tenders: [],
    bids: [],
    contracts: [],
    progressReports: [],
  };
}

/** Table contents without generated IDs, in a stable order. */
async function snapshot(prisma: PrismaClient) {
  const strip = <T extends { id: number }>(rows: T[]) => rows.map(({ id: _id, ...rest }) => rest);
  return {
    adminUnits: await prisma.adminUnit.findMany({ orderBy: { code: "asc" } }),
    sourceDocuments: await prisma.sourceDocument.findMany({ orderBy: { id: "asc" } }),
    projects: await prisma.project.findMany({ orderBy: { id: "asc" } }),
    budgetLines: strip(await prisma.budgetLine.findMany({ orderBy: { id: "asc" } })),
    tenders: await prisma.tender.findMany({ orderBy: { id: "asc" } }),
    bids: strip(await prisma.bid.findMany({ orderBy: { id: "asc" } })),
    contracts: strip(await prisma.contract.findMany({ orderBy: { id: "asc" } })),
    progressReports: strip(await prisma.progressReport.findMany({ orderBy: { id: "asc" } })),
    importRuns: (await prisma.importRun.findMany()).map(({ id: _id, ranAt: _ranAt, ...rest }) => rest),
  };
}
