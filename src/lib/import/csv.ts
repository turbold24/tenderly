import { parse } from "csv-parse/sync";
import type { ImportIssue } from "./errors";

export type RawRow = {
  /** Spreadsheet row number: the header is row 1, the first data row is row 2. */
  rowNumber: number;
  /** Normalized cell text for every expected column ("" when blank). */
  cells: Record<string, string>;
};

export type RawTable = { file: string; rows: RawRow[] };

/**
 * Removes things that are invisible in a spreadsheet but break matching:
 * zero-width characters, non-breaking spaces, surrounding whitespace, and
 * differing Unicode compositions of the same letter.
 */
export function normalizeCell(text: string): string {
  return text
    .replace(/[​-‍⁠﻿]/g, "")
    .replace(/[   ]/g, " ")
    .normalize("NFC")
    .trim();
}

/** Spreadsheet column letter for a 0-based index: 0 → A, 26 → AA. */
export function columnLetter(index: number): string {
  let n = index + 1;
  let letters = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    letters = String.fromCharCode(65 + rem) + letters;
    n = Math.floor((n - 1) / 26);
  }
  return letters;
}

/**
 * Parses one CSV file. The header row must contain every expected column
 * (in any order, case-insensitive). Columns whose header starts with "_" are
 * ignored, so the sheet can keep helper columns. Fully blank rows are
 * skipped but still counted, so row numbers match the sheet.
 */
export function parseCsvText(
  file: string,
  text: string,
  expectedColumns: readonly string[],
): { table: RawTable | null; issues: ImportIssue[] } {
  const issues: ImportIssue[] = [];
  const fileIssue = (message: string, row: number | null = null, field: string | null = null) =>
    issues.push({ file, row, field, message });

  let records: string[][];
  try {
    records = parse(text, { bom: true, relax_column_count: true, skip_empty_lines: false });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    fileIssue(`could not be read as CSV: ${message}`);
    return { table: null, issues };
  }

  const headerRecord = records[0];
  if (!headerRecord || headerRecord.every((c) => normalizeCell(c) === "")) {
    fileIssue("is empty; the first row must contain the column names");
    return { table: null, issues };
  }

  const header = headerRecord.map((c) => normalizeCell(c).toLowerCase());
  const dataRecords = records.slice(1);
  const columnIndex = new Map<string, number>();

  header.forEach((name, index) => {
    const letter = columnLetter(index);
    if (name === "") {
      const hasData = dataRecords.some((r) => normalizeCell(r[index] ?? "") !== "");
      if (hasData) fileIssue(`column ${letter} has data but no column name in row 1`, 1);
      return;
    }
    if (name.startsWith("_")) return;
    if (!expectedColumns.includes(name)) {
      fileIssue(
        `unknown column "${name}" (column ${letter}); expected columns are: ${expectedColumns.join(", ")}. ` +
          `Start a column name with "_" to keep your own notes in it.`,
        1,
      );
      return;
    }
    if (columnIndex.has(name)) {
      fileIssue(`column "${name}" appears more than once`, 1);
      return;
    }
    columnIndex.set(name, index);
  });

  for (const name of expectedColumns) {
    if (!columnIndex.has(name)) fileIssue(`missing column "${name}"`, 1);
  }
  if (issues.length > 0) return { table: null, issues };

  const rows: RawRow[] = [];
  dataRecords.forEach((record, i) => {
    const rowNumber = i + 2;
    const normalized = record.map(normalizeCell);
    if (normalized.every((c) => c === "")) return;

    const strayIndex = normalized.findIndex((c, idx) => c !== "" && idx >= header.length);
    if (strayIndex !== -1) {
      fileIssue(`has a value in column ${columnLetter(strayIndex)}, which has no column name`, rowNumber);
      return;
    }

    const cells: Record<string, string> = {};
    for (const [name, idx] of columnIndex) cells[name] = normalized[idx] ?? "";
    rows.push({ rowNumber, cells });
  });

  return { table: { file, rows }, issues };
}
