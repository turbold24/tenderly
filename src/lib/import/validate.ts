/**
 * Validates a whole import directory: every row against its schema, then the
 * rules that span rows and files (unique IDs, references, bid consistency).
 * Nothing here touches the database.
 */
import type { Prisma } from "@/generated/prisma/client";
import { formatIsoDate } from "@/lib/dates";
import type { RawTable } from "./csv";
import type { ImportIssue } from "./errors";
import { ROW_SCHEMAS, type RowOutput } from "./schemas";
import { TABLE_NAMES, type TableName, fileNameOf } from "./tables";

export type RawDataset = Record<TableName, RawTable>;

export type Dataset = {
  adminUnits: Prisma.AdminUnitCreateManyInput[];
  sourceDocuments: Prisma.SourceDocumentCreateManyInput[];
  projects: Prisma.ProjectCreateManyInput[];
  budgetLines: Prisma.BudgetLineCreateManyInput[];
  tenders: Prisma.TenderCreateManyInput[];
  bids: Prisma.BidCreateManyInput[];
  contracts: Prisma.ContractCreateManyInput[];
  progressReports: Prisma.ProgressReportCreateManyInput[];
};

export type ValidationResult =
  | { ok: true; dataset: Dataset }
  | { ok: false; issues: ImportIssue[] };

type Parsed<T> = { rowNumber: number; data: T };

/** Set of IDs with case-insensitive "did you mean" suggestions. */
class KeyIndex {
  private readonly exact = new Set<string>();
  private readonly folded = new Map<string, string>();

  constructor(values: Iterable<string>) {
    for (const v of values) {
      if (v === "") continue;
      this.exact.add(v);
      if (!this.folded.has(v.toLowerCase())) this.folded.set(v.toLowerCase(), v);
    }
  }

  has(value: string): boolean {
    return this.exact.has(value);
  }

  suggest(value: string): string | undefined {
    return this.folded.get(value.toLowerCase());
  }
}

export function validateDataset(raw: RawDataset): ValidationResult {
  const issues: ImportIssue[] = [];
  // Cells that already failed field validation; skip them in reference checks
  // so the same cell is not reported twice.
  const failedCells = new Set<string>();
  const cellKey = (file: string, row: number, field: string) => `${file}\u0000${row}\u0000${field}`;

  const add = (table: TableName, row: number | null, field: string | null, message: string) =>
    issues.push({ file: fileNameOf(table), row, field, message });

  function parseTable<T extends TableName>(table: T): Parsed<RowOutput<T>>[] {
    const result = parseRows(table, raw[table]);
    for (const i of result.issues) {
      issues.push(i);
      if (i.row !== null && i.field !== null) failedCells.add(cellKey(table, i.row, i.field));
    }
    return result.parsed;
  }

  const adminUnits = parseTable("admin_units");
  const sourceDocuments = parseTable("source_documents");
  const projects = parseTable("projects");
  const budgetLines = parseTable("budget_lines");
  const tenders = parseTable("tenders");
  const bids = parseTable("bids");
  const contracts = parseTable("contracts");
  const progressReports = parseTable("progress_reports");

  // ---- unique keys (case-insensitive, so "P001" and "p001" cannot coexist)
  function checkUnique(table: TableName, column: string, what: string): KeyIndex {
    const firstSeen = new Map<string, number>();
    const values: string[] = [];
    for (const row of raw[table].rows) {
      const value = row.cells[column] ?? "";
      if (value === "") continue;
      const folded = value.toLowerCase();
      const first = firstSeen.get(folded);
      if (first !== undefined) {
        add(table, row.rowNumber, column, `duplicate ${what} "${value}" (already used in row ${first})`);
      } else {
        firstSeen.set(folded, row.rowNumber);
        values.push(value);
      }
    }
    return new KeyIndex(values);
  }

  const adminUnitCodes = checkUnique("admin_units", "code", "code");
  const documentIds = checkUnique("source_documents", "id", "id");
  const projectIds = checkUnique("projects", "id", "id");
  checkUnique("projects", "slug", "slug");
  const tenderIds = checkUnique("tenders", "id", "id");

  // ---- references between files (checked on the raw cells, so a row with
  // an unrelated error still has its references checked)
  function checkRef(table: TableName, column: string, index: KeyIndex, target: TableName, targetColumn: string) {
    for (const row of raw[table].rows) {
      const value = row.cells[column] ?? "";
      if (value === "" || index.has(value)) continue;
      if (failedCells.has(cellKey(table, row.rowNumber, column))) continue;
      const suggestion = index.suggest(value);
      add(
        table,
        row.rowNumber,
        column,
        `"${value}" does not match any ${targetColumn} in ${fileNameOf(target)}` +
          (suggestion ? ` (did you mean "${suggestion}"?)` : ""),
      );
    }
  }

  checkRef("admin_units", "parent_code", adminUnitCodes, "admin_units", "code");
  checkRef("projects", "admin_unit_code", adminUnitCodes, "admin_units", "code");
  for (const table of ["budget_lines", "tenders", "contracts", "progress_reports"] as const) {
    checkRef(table, "project_id", projectIds, "projects", "id");
  }
  for (const table of ["budget_lines", "tenders", "bids", "contracts", "progress_reports"] as const) {
    checkRef(table, "source_document_id", documentIds, "source_documents", "id");
  }
  checkRef("contracts", "extension_source_document_id", documentIds, "source_documents", "id");
  checkRef("contracts", "handover_source_document_id", documentIds, "source_documents", "id");
  checkRef("bids", "tender_id", tenderIds, "tenders", "id");
  checkRef("contracts", "tender_id", tenderIds, "tenders", "id");

  // ---- admin unit hierarchy must not loop
  const parentOf = new Map(adminUnits.map((u) => [u.data.code, u.data.parentCode ?? null]));
  for (const unit of adminUnits) {
    const seen = new Set<string>([unit.data.code]);
    let current = unit.data.parentCode ?? null;
    while (current !== null) {
      if (current === unit.data.code) {
        add("admin_units", unit.rowNumber, "parent_code", "the parent_code chain loops back to this unit");
        break;
      }
      if (seen.has(current)) break; // a loop further up; reported on its own rows
      seen.add(current);
      current = parentOf.get(current) ?? null;
    }
  }

  // ---- every project needs a budget line: its name and location come from it
  const projectsWithBudget = new Set(raw.budget_lines.rows.map((r) => r.cells.project_id ?? ""));
  for (const project of projects) {
    if (!projectsWithBudget.has(project.data.id)) {
      add(
        "projects",
        project.rowNumber,
        "id",
        `project "${project.data.id}" has no row in ${fileNameOf("budget_lines")}; ` +
          "every project needs the budget line its name and location come from",
      );
    }
  }

  // ---- bids: one winner per tender, one bid per company per tender
  const bidsByTender = groupBy(bids, (b) => b.data.tenderId);
  for (const [tenderId, tenderBids] of bidsByTender) {
    let winnerRow: number | null = null;
    const registerRow = new Map<string, number>();
    for (const bid of tenderBids) {
      if (bid.data.isWinner) {
        if (winnerRow === null) {
          winnerRow = bid.rowNumber;
        } else {
          add(
            "bids",
            bid.rowNumber,
            "is_winner",
            `tender "${tenderId}" already has a winning bid in row ${winnerRow}; ` +
              "only one bid per tender can win (enter each lot as its own row in tenders.csv)",
          );
        }
      }
      const first = registerRow.get(bid.data.supplierRegister);
      if (first !== undefined) {
        add(
          "bids",
          bid.rowNumber,
          "supplier_register",
          `company ${bid.data.supplierRegister} already has a bid for tender "${tenderId}" in row ${first}`,
        );
      } else {
        registerRow.set(bid.data.supplierRegister, bid.rowNumber);
      }
    }
  }

  // ---- bid list completeness must agree with the number of bid rows
  const bidRowCount = new Map<string, number>();
  for (const row of raw.bids.rows) {
    const id = row.cells.tender_id ?? "";
    bidRowCount.set(id, (bidRowCount.get(id) ?? 0) + 1);
  }
  for (const tender of tenders) {
    const t = tender.data;
    const rows = bidRowCount.get(t.id) ?? 0;
    const reported = t.reportedBidderCount ?? null;
    if (t.bidListStatus === "COMPLETE") {
      if (reported === null) {
        add(
          "tenders",
          tender.rowNumber,
          "reported_bidder_count",
          "is required when bid_list_status is COMPLETE: how many bids does the source document say were submitted?",
        );
      } else if (rows !== reported) {
        add(
          "tenders",
          tender.rowNumber,
          "bid_list_status",
          `is COMPLETE, but bids.csv has ${rows} bid(s) for this tender and reported_bidder_count is ${reported}`,
        );
      }
    } else if (reported !== null && rows > reported) {
      add(
        "tenders",
        tender.rowNumber,
        "reported_bidder_count",
        `is ${reported}, but bids.csv has ${rows} bids for this tender`,
      );
    }
  }

  // ---- a contract's tender must be for the same project and not rejected
  const tenderById = new Map(tenders.map((t) => [t.data.id, t.data]));
  for (const contract of contracts) {
    const c = contract.data;
    if (!c.tenderId) continue;
    const tender = tenderById.get(c.tenderId);
    if (!tender) continue;
    if (tender.projectId !== c.projectId) {
      add(
        "contracts",
        contract.rowNumber,
        "tender_id",
        `tender "${c.tenderId}" belongs to project "${tender.projectId}", but this contract is for project "${c.projectId}"`,
      );
    }
    if (tender.verificationStatus === "REJECTED") {
      add(
        "contracts",
        contract.rowNumber,
        "tender_id",
        `tender "${c.tenderId}" has verification_status REJECTED; remove the link or correct the tender`,
      );
    }
  }

  // ---- one progress report per project per date ("latest" must be unambiguous)
  const reportRow = new Map<string, number>();
  for (const report of progressReports) {
    const date = formatIsoDate(report.data.reportDate as Date);
    const key = `${report.data.projectId}\u0000${date}`;
    const first = reportRow.get(key);
    if (first !== undefined) {
      add(
        "progress_reports",
        report.rowNumber,
        "report_date",
        `project "${report.data.projectId}" already has a progress report dated ${date} in row ${first}`,
      );
    } else {
      reportRow.set(key, report.rowNumber);
    }
  }

  if (issues.length > 0) return { ok: false, issues };

  const rows = <T>(parsed: Parsed<T>[]) => parsed.map((p) => p.data);
  return {
    ok: true,
    dataset: {
      adminUnits: rows(adminUnits),
      sourceDocuments: rows(sourceDocuments),
      projects: rows(projects),
      budgetLines: rows(budgetLines),
      tenders: rows(tenders),
      bids: rows(bids),
      contracts: rows(contracts),
      progressReports: rows(progressReports),
    },
  };
}

/** Checks every row of one table against its schema. */
function parseRows<T extends TableName>(
  table: T,
  rawTable: RawTable,
): { parsed: Parsed<RowOutput<T>>[]; issues: ImportIssue[] } {
  const schema = ROW_SCHEMAS[table];
  const parsed: Parsed<RowOutput<T>>[] = [];
  const issues: ImportIssue[] = [];
  for (const row of rawTable.rows) {
    const result = schema.safeParse(row.cells);
    if (result.success) {
      parsed.push({ rowNumber: row.rowNumber, data: result.data as RowOutput<T> });
      continue;
    }
    for (const zodIssue of result.error.issues) {
      const field = zodIssue.path.length > 0 ? String(zodIssue.path[0]) : null;
      issues.push({ file: fileNameOf(table), row: row.rowNumber, field, message: zodIssue.message });
    }
  }
  return { parsed, issues };
}

/**
 * Row-by-row checks only, for when some files are missing or unreadable:
 * the person still gets every row problem in the files that could be read.
 * Checks across files need all of them and are skipped.
 */
export function validateRowsOnly(tables: Partial<RawDataset>): ImportIssue[] {
  return TABLE_NAMES.flatMap((table) => {
    const rawTable = tables[table];
    return rawTable ? parseRows(table, rawTable).issues : [];
  });
}

function groupBy<T, K>(items: T[], key: (item: T) => K): Map<K, T[]> {
  const groups = new Map<K, T[]>();
  for (const item of items) {
    const k = key(item);
    const list = groups.get(k);
    if (list) list.push(item);
    else groups.set(k, [item]);
  }
  return groups;
}

/** All table names, in the order issues should be printed. */
export const FILE_ORDER = TABLE_NAMES.map(fileNameOf);
