import type { ImportRun, Prisma, PrismaClient } from "@/generated/prisma/client";
import { diffSnapshots, readSnapshot } from "./changes";
import type { Dataset } from "./validate";

export type TransactionClient = Prisma.TransactionClient;

export type LoadOptions = {
  /** "Today" for this import and its signals. */
  asOfDate: Date;
  /** Directory the data came from, as given on the command line. */
  sourceDir: string;
  /**
   * Runs inside the same transaction after all rows are written (signal
   * generation hooks in here). Throwing rolls back the whole import.
   */
  afterLoad?: (tx: TransactionClient, run: ImportRun) => Promise<void>;
};

export type LoadSummary = {
  importRun: ImportRun;
  counts: Record<keyof Dataset, number>;
  /**
   * How many "what's new" entries this import added (lib/import/changes.ts).
   * Null on the first import: with nothing to compare with, nothing is new.
   */
  changes: number | null;
};

// Arbitrary constant: serializes concurrent imports against the same database.
const IMPORT_LOCK_KEY = 74_271_001;

/**
 * Replaces every data table with `dataset` in one transaction. If anything
 * fails, the previous dataset is left exactly as it was. What the new data
 * changes is added to ImportChange, the one table that is never cleared.
 */
export async function loadDataset(
  prisma: PrismaClient,
  dataset: Dataset,
  options: LoadOptions,
): Promise<LoadSummary> {
  return prisma.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${IMPORT_LOCK_KEY})`;

      // What the site showed until now, to tell what this import changes.
      const before = (await tx.importRun.count()) > 0 ? await readSnapshot(tx) : null;

      // Children before parents.
      await tx.signal.deleteMany();
      await tx.projectRiskIndex.deleteMany();
      await tx.blacklistEntry.deleteMany();
      await tx.complaint.deleteMany();
      await tx.progressReport.deleteMany();
      await tx.contract.deleteMany();
      await tx.bid.deleteMany();
      await tx.tender.deleteMany();
      await tx.budgetLine.deleteMany();
      await tx.project.deleteMany();
      await tx.sourceDocument.deleteMany();
      await tx.adminUnit.deleteMany();
      await tx.importRun.deleteMany();

      // Parents before children.
      await tx.adminUnit.createMany({ data: parentsFirst(dataset.adminUnits) });
      await tx.sourceDocument.createMany({ data: dataset.sourceDocuments });
      await tx.project.createMany({ data: dataset.projects });
      await tx.budgetLine.createMany({ data: dataset.budgetLines });
      await tx.tender.createMany({ data: dataset.tenders });
      await tx.bid.createMany({ data: dataset.bids });
      await tx.contract.createMany({ data: dataset.contracts });
      await tx.progressReport.createMany({ data: dataset.progressReports });
      await tx.complaint.createMany({ data: dataset.complaints });
      await tx.blacklistEntry.createMany({ data: dataset.blacklist });

      const importRun = await tx.importRun.create({
        data: { asOfDate: options.asOfDate, sourceDir: options.sourceDir },
      });

      if (options.afterLoad) await options.afterLoad(tx, importRun);

      // After afterLoad, so the new signals are compared too.
      const changes = before ? diffSnapshots(before, await readSnapshot(tx)) : null;
      if (changes && changes.length > 0) {
        await tx.importChange.createMany({
          data: changes.map((c) => ({ ...c, importedAt: importRun.ranAt, asOfDate: importRun.asOfDate })),
        });
      }

      return {
        importRun,
        changes: changes ? changes.length : null,
        counts: {
          adminUnits: dataset.adminUnits.length,
          sourceDocuments: dataset.sourceDocuments.length,
          projects: dataset.projects.length,
          budgetLines: dataset.budgetLines.length,
          tenders: dataset.tenders.length,
          bids: dataset.bids.length,
          contracts: dataset.contracts.length,
          progressReports: dataset.progressReports.length,
          complaints: dataset.complaints.length,
          blacklist: dataset.blacklist.length,
        },
      };
    },
    { maxWait: 10_000, timeout: 120_000 },
  );
}

/** Orders admin units so every parent is inserted before its children. */
export function parentsFirst(
  units: Prisma.AdminUnitCreateManyInput[],
): Prisma.AdminUnitCreateManyInput[] {
  const byCode = new Map(units.map((u) => [u.code, u]));
  const ordered: Prisma.AdminUnitCreateManyInput[] = [];
  const placed = new Set<string>();
  const visit = (unit: Prisma.AdminUnitCreateManyInput, depth: number) => {
    if (placed.has(unit.code) || depth > units.length) return;
    const parent = unit.parentCode ? byCode.get(unit.parentCode) : undefined;
    if (parent) visit(parent, depth + 1);
    placed.add(unit.code);
    ordered.push(unit);
  };
  for (const unit of units) visit(unit, 0);
  return ordered;
}
