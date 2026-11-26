import { parse } from "csv-parse/sync";
import type { ImportIssue } from "./errors";
import { EXAMPLE_PREFIX } from "./tables";

/**
 * Layout of every tab, which is downloaded from Google Sheets as is
 * (File → Download → CSV), so CSV row numbers equal sheet row numbers.
 */
export const SHEET_LAYOUT = {
  /** Rows 1–4: title and instructions; ignored. */
  headerRow: 5,
  /** Row 6: a description of each column; ignored. */
  descriptionRow: 6,
  /** Row 7: the ЖИШЭЭ example row. */
  exampleRow: 7,
  firstDataRow: 8,
} as const;

export type RawRow = {
  /** Sheet row number (same as the CSV row number). */
  rowNumber: number;
  /** Normalized cell text for every expected column ("" when blank). */
  cells: Record<string, string>;
};

export type RawTable = {
  file: string;
  rows: RawRow[];
  /** Row numbers of ЖИШЭЭ example rows that were skipped. */
  exampleRows: number[];
};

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
 * Parses one tab downloaded as CSV. Row 5 must hold every expected column
 * (any order, case-insensitive) except those in `optionalColumns`, which read
 * as blank when missing; columns starting with "_" are ignored so the
 * sheet can keep helper columns. Rows 1–4 and 6 are ignored. From row 7 on,
 * fully blank rows and ЖИШЭЭ example rows (by `exampleKeyColumn`) are
 * skipped; any other row on row 7 is an error, because row 7 is reserved for
 * the example and real data starts on row 8.
 */
export function parseCsvText(
  file: string,
  text: string,
  expectedColumns: readonly string[],
  exampleKeyColumn: string,
  optionalColumns: readonly string[] = [],
): { table: RawTable | null; issues: ImportIssue[] } {
  const issues: ImportIssue[] = [];
  const fileIssue = (message: string, row: number | null = null, field: string | null = null) =>
    issues.push({ file, row, field, message });
  const { headerRow, exampleRow } = SHEET_LAYOUT;

  let records: string[][];
  try {
    records = parse(text, { bom: true, relax_column_count: true, skip_empty_lines: false });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    fileIssue(`could not be read as CSV: ${message}`);
    return { table: null, issues };
  }

  const headerRecord = records[headerRow - 1];
  const header = (headerRecord ?? []).map((c) => normalizeCell(c).toLowerCase());
  if (!header.some((name) => expectedColumns.includes(name))) {
    const found = records
      .slice(0, 10)
      .findIndex((r) => r.some((c) => expectedColumns.includes(normalizeCell(c).toLowerCase())));
    fileIssue(
      found !== -1
        ? `the column names are on row ${found + 1}, but they must be on row ${headerRow}. ` +
            "Download the tab from Google Sheets as it is (File → Download → CSV), without adding or deleting rows"
        : `row ${headerRow} must contain the column names (${expectedColumns.join(", ")})`,
      headerRow,
    );
    return { table: null, issues };
  }

  const dataStart = exampleRow - 1; // index of row 7
  const dataRecords = records.slice(dataStart);
  const columnIndex = new Map<string, number>();

  header.forEach((name, index) => {
    const letter = columnLetter(index);
    if (name === "") {
      const hasData = dataRecords.some((r) => normalizeCell(r[index] ?? "") !== "");
      if (hasData) fileIssue(`column ${letter} has data but no column name in row ${headerRow}`, headerRow);
      return;
    }
    if (name.startsWith("_")) return;
    if (!expectedColumns.includes(name)) {
      fileIssue(
        `unknown column "${name}" (column ${letter}); expected columns are: ${expectedColumns.join(", ")}. ` +
          `Start a column name with "_" to keep your own notes in it.`,
        headerRow,
      );
      return;
    }
    if (columnIndex.has(name)) {
      fileIssue(`column "${name}" appears more than once`, headerRow);
      return;
    }
    columnIndex.set(name, index);
  });

  for (const name of expectedColumns) {
    if (!columnIndex.has(name) && !optionalColumns.includes(name)) fileIssue(`missing column "${name}"`, headerRow);
  }
  if (issues.length > 0) return { table: null, issues };

  const rows: RawRow[] = [];
  const exampleRows: number[] = [];
  dataRecords.forEach((record, i) => {
    const rowNumber = dataStart + i + 1;
    const normalized = record.map(normalizeCell);
    if (normalized.every((c) => c === "")) return;

    const strayIndex = normalized.findIndex((c, idx) => c !== "" && idx >= header.length);
    if (strayIndex !== -1) {
      fileIssue(`has a value in column ${columnLetter(strayIndex)}, which has no column name`, rowNumber);
      return;
    }

    const cells: Record<string, string> = {};
    for (const name of expectedColumns) {
      const idx = columnIndex.get(name);
      cells[name] = idx === undefined ? "" : (normalized[idx] ?? "");
    }

    if ((cells[exampleKeyColumn] ?? "").startsWith(EXAMPLE_PREFIX)) {
      exampleRows.push(rowNumber);
      return;
    }
    if (rowNumber === exampleRow) {
      fileIssue(
        `row ${exampleRow} is reserved for the ${EXAMPLE_PREFIX} example and is never imported; ` +
          `enter real data from row ${SHEET_LAYOUT.firstDataRow}`,
        rowNumber,
        exampleKeyColumn,
      );
      return;
    }
    rows.push({ rowNumber, cells });
  });

  return { table: { file, rows, exampleRows }, issues };
}
