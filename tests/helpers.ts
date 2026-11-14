import { expect } from "vitest";
import type { ImportIssue } from "@/lib/import/errors";
import { readDatasetDir } from "@/lib/import/read";
import { COLUMNS } from "@/lib/import/schemas";
import type { TableName } from "@/lib/import/tables";
import { type RawDataset, type ValidationResult, validateDataset } from "@/lib/import/validate";

export const SAMPLE_DIR = "data/sample";
export const TEMPLATE_DIR = "data/template";

let sampleCache: RawDataset | null = null;

/** A fresh, mutable copy of the parsed sample CSVs (rows keyed by sheet row number). */
export async function sampleRaw(): Promise<RawDataset> {
  if (!sampleCache) {
    const { raw, issues } = await readDatasetDir(SAMPLE_DIR);
    if (!raw) throw new Error(`sample data failed to read: ${JSON.stringify(issues)}`);
    sampleCache = raw;
  }
  return structuredClone(sampleCache);
}

/** Sets one cell, addressing the row by its sheet row number. */
export function setCell(
  raw: RawDataset,
  table: TableName,
  rowNumber: number,
  column: string,
  value: string,
): RawDataset {
  const row = raw[table].rows.find((r) => r.rowNumber === rowNumber);
  if (!row) throw new Error(`${table} has no row ${rowNumber}`);
  if (!(column in row.cells)) throw new Error(`${table} has no column ${column}`);
  row.cells[column] = value;
  return raw;
}

/** Appends a row; unspecified columns are blank. Returns its sheet row number. */
export function appendRow(raw: RawDataset, table: TableName, cells: Record<string, string>): number {
  for (const column of Object.keys(cells)) {
    if (!COLUMNS[table].includes(column)) throw new Error(`${table} has no column ${column}`);
  }
  const rows = raw[table].rows;
  const rowNumber = (rows.at(-1)?.rowNumber ?? 7) + 1;
  const full: Record<string, string> = {};
  for (const column of COLUMNS[table]) full[column] = cells[column] ?? "";
  rows.push({ rowNumber, cells: full });
  return rowNumber;
}

export function removeRows(
  raw: RawDataset,
  table: TableName,
  predicate: (cells: Record<string, string>) => boolean,
): RawDataset {
  raw[table].rows = raw[table].rows.filter((r) => !predicate(r.cells));
  return raw;
}

export function issuesOf(result: ValidationResult): ImportIssue[] {
  return result.ok ? [] : result.issues;
}

/** Validates and asserts that exactly the given issue (by file/row/field and message pattern) is reported. */
export function expectOnlyIssue(
  raw: RawDataset,
  expected: { file: string; row: number | null; field: string | null; message: RegExp },
): void {
  const issues = issuesOf(validateDataset(raw));
  expect(issues).toHaveLength(1);
  expect(issues[0]).toMatchObject({ file: expected.file, row: expected.row, field: expected.field });
  expect(issues[0]!.message).toMatch(expected.message);
}

/** Builds CSV text laid out like a Google Sheets download: rows 1–4, header on 5, description on 6. */
export function sheetCsv(header: string[], dataRows: string[][], descriptions?: string[]): string {
  const blank = header.map(() => "");
  const lines = [
    blank,
    ["Title", ...blank.slice(1)],
    ["Instructions", ...blank.slice(1)],
    blank,
    header,
    descriptions ?? header.map((h) => `about ${h}`),
    ...dataRows,
  ];
  return lines.map((cells) => cells.map(quote).join(",")).join("\n") + "\n";
}

function quote(cell: string): string {
  return /[",\n]/.test(cell) ? `"${cell.replaceAll('"', '""')}"` : cell;
}
