/**
 * The CSV files an import directory must contain, in load order
 * (referenced tables first), with the Google Sheet tab each comes from.
 */
export const TABLE_NAMES = [
  "admin_units",
  "source_documents",
  "projects",
  "budget_lines",
  "tenders",
  "bids",
  "contracts",
  "progress_reports",
  "complaints",
  "blacklist",
] as const;

/**
 * Tabs the sheet may not have yet. A missing file reads as a tab with no
 * rows, so an import never fails over one; the rules that need it return
 * "Тооцох боломжгүй" instead. Every other file must be there.
 */
export const OPTIONAL_TABLES: ReadonlySet<TableName> = new Set(["complaints", "blacklist"]);

export type TableName = (typeof TABLE_NAMES)[number];

export const SHEET_TAB: Record<TableName, string> = {
  admin_units: "AdminUnits",
  source_documents: "Sources",
  projects: "Projects",
  budget_lines: "Budgets",
  tenders: "Tenders",
  bids: "Bids",
  contracts: "Contracts",
  progress_reports: "Progress",
  complaints: "Complaints",
  blacklist: "Blacklist",
};

/**
 * The column that identifies a row (or its parent). A row whose value here
 * starts with EXAMPLE_PREFIX is one of the sheet's examples and is skipped.
 */
export const EXAMPLE_KEY_COLUMN: Record<TableName, string> = {
  admin_units: "admin_unit_code",
  source_documents: "source_document_id",
  projects: "project_id",
  budget_lines: "project_id",
  tenders: "tender_id",
  bids: "tender_id",
  contracts: "project_id",
  progress_reports: "project_id",
  complaints: "tender_id",
  blacklist: "source_document_id",
};

/** Marks example rows in the sheet and every name in the fictional sample data. */
export const EXAMPLE_PREFIX = "ЖИШЭЭ";

export function fileNameOf(table: TableName): string {
  return `${table}.csv`;
}
