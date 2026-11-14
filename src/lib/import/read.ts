import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { parseCsvText, type RawTable } from "./csv";
import type { ImportIssue } from "./errors";
import { COLUMNS } from "./schemas";
import { TABLE_NAMES, type TableName, fileNameOf } from "./tables";
import { type RawDataset, type ValidationResult, validateDataset } from "./validate";

/** Reads and parses every CSV in `dir`. Returns null tables when a file is missing or malformed. */
export async function readDatasetDir(
  dir: string,
): Promise<{ raw: RawDataset | null; issues: ImportIssue[] }> {
  const issues: ImportIssue[] = [];

  const info = await stat(dir).catch(() => null);
  if (!info?.isDirectory()) {
    return {
      raw: null,
      issues: [{ file: dir, row: null, field: null, message: "is not a directory" }],
    };
  }

  const tables: Partial<Record<TableName, RawTable>> = {};
  for (const table of TABLE_NAMES) {
    const file = fileNameOf(table);
    let text: string;
    try {
      text = await readFile(path.join(dir, file), "utf8");
    } catch {
      issues.push({
        file,
        row: null,
        field: null,
        message: `is missing from ${dir}; every import needs all ${TABLE_NAMES.length} files (a file may contain just the header row)`,
      });
      continue;
    }
    const parsed = parseCsvText(file, text, COLUMNS[table]);
    issues.push(...parsed.issues);
    if (parsed.table) tables[table] = parsed.table;
  }

  if (issues.length > 0) return { raw: null, issues };
  return { raw: tables as RawDataset, issues };
}

/** Reads and fully validates `dir` without touching the database. */
export async function validateDatasetDir(dir: string): Promise<ValidationResult> {
  const { raw, issues } = await readDatasetDir(dir);
  if (!raw) return { ok: false, issues };
  return validateDataset(raw);
}
