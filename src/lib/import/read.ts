import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { parseCsvText, type RawTable } from "./csv";
import type { ImportIssue } from "./errors";
import { COLUMNS, OPTIONAL_COLUMNS } from "./schemas";
import { EXAMPLE_KEY_COLUMN, OPTIONAL_TABLES, TABLE_NAMES, type TableName, fileNameOf } from "./tables";
import {
  type RawDataset,
  type ValidationResult,
  validateDataset,
  validateRowsOnly,
} from "./validate";

export type DirectoryRead = {
  /** All tables, or null if any file is missing or unreadable. */
  raw: RawDataset | null;
  /** The tables that could be read, even when others could not. */
  tables: Partial<RawDataset>;
  issues: ImportIssue[];
};

/** Reads and parses every CSV in `dir`. */
export async function readDatasetDir(dir: string): Promise<DirectoryRead> {
  const issues: ImportIssue[] = [];
  const tables: Partial<Record<TableName, RawTable>> = {};

  const info = await stat(dir).catch(() => null);
  if (!info?.isDirectory()) {
    return {
      raw: null,
      tables,
      issues: [{ file: dir, row: null, field: null, message: "is not a directory" }],
    };
  }

  for (const table of TABLE_NAMES) {
    const file = fileNameOf(table);
    let text: string;
    try {
      text = await readFile(path.join(dir, file), "utf8");
    } catch {
      // An optional tab the sheet does not have yet reads as a tab with no rows.
      if (OPTIONAL_TABLES.has(table)) {
        tables[table] = { file, rows: [], exampleRows: [] };
        continue;
      }
      const required = TABLE_NAMES.filter((t) => !OPTIONAL_TABLES.has(t)).length;
      issues.push({
        file,
        row: null,
        field: null,
        message: `is missing from ${dir}; every import needs all ${required} required files: download every tab, even one with no data yet`,
      });
      continue;
    }
    const parsed = parseCsvText(file, text, COLUMNS[table], EXAMPLE_KEY_COLUMN[table], OPTIONAL_COLUMNS[table]);
    issues.push(...parsed.issues);
    if (parsed.table) tables[table] = parsed.table;
  }

  const complete = issues.length === 0 && TABLE_NAMES.every((t) => tables[t] !== undefined);
  return { raw: complete ? (tables as RawDataset) : null, tables, issues };
}

/**
 * Reads and fully validates `dir` without touching the database. If some
 * files are missing or unreadable, the rows of the others are still checked
 * so every problem is reported in one run.
 */
export async function validateDatasetDir(dir: string): Promise<ValidationResult> {
  const { raw, tables, issues } = await readDatasetDir(dir);
  if (!raw) return { ok: false, issues: [...issues, ...validateRowsOnly(tables)] };
  return validateDataset(raw);
}
