/**
 * The CSV files an import directory must contain, in load order
 * (referenced tables first).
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
] as const;

export type TableName = (typeof TABLE_NAMES)[number];

export function fileNameOf(table: TableName): string {
  return `${table}.csv`;
}
