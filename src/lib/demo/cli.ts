/**
 * pnpm run demo --base=<dir> --out=<dir>
 *
 * Writes a dataset directory for the demo site: every row of the real
 * dataset in --base, unchanged, plus invented rows (generate.ts) for each
 * district the real data has no project in. The result is validated with the
 * importer's own rules before the command reports success.
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";
import { DISTRICTS, districtFromProjectId, getDistrict } from "@/lib/districts";
import { SHEET_LAYOUT } from "@/lib/import/csv";
import { formatIssue, sortIssues } from "@/lib/import/errors";
import { readDatasetDir, validateDatasetDir } from "@/lib/import/read";
import { COLUMNS } from "@/lib/import/schemas";
import { DEMO_MARKER_FILE } from "@/lib/import/safety";
import { TABLE_NAMES, type TableName, fileNameOf } from "@/lib/import/tables";
import { FILE_ORDER } from "@/lib/import/validate";
import { toCsv } from "@/lib/sync/cli";
import { type DemoRow, type DemoRows, generateDistrict } from "./generate";

export const DEMO_EXIT = { ok: 0, invalidData: 1, usage: 2 } as const;

export const DEMO_USAGE = `Usage: pnpm run demo --base=<dir> --out=<dir>

Builds the demo site's dataset: the real rows in --base plus invented rows for
every district without a real project. Import the result with
"pnpm run import <out>" (in production: --allow-production --allow-demo).

  --base=<dir>   the real dataset (a sheet download, e.g. data/sheets)
  --out=<dir>    where to write the demo dataset; must not be --base`;

type Io = { out: (line: string) => void; err: (line: string) => void };

/** Columns whose value names a row; a generated ID must not repeat a real one. */
const ID_COLUMNS: Partial<Record<TableName, string>> = {
  source_documents: "source_document_id",
  projects: "project_id",
  tenders: "tender_id",
};

/** The invented rows for every district that is not in `withData`. */
export function generateDemoRows(withData: ReadonlySet<string>): DemoRows {
  const all = Object.fromEntries(TABLE_NAMES.map((t) => [t, [] as DemoRow[]])) as DemoRows;
  DISTRICTS.forEach((district, index) => {
    if (withData.has(district.code)) return;
    const rows = generateDistrict(district, index);
    for (const table of TABLE_NAMES) all[table].push(...rows[table]);
  });
  return all;
}

/** One tab as the importer reads it: names on row 5, row 7 left for the example, data from row 8. */
export function demoCsv(table: TableName, rows: readonly DemoRow[]): string {
  const columns = COLUMNS[table];
  const lines: string[][] = Array.from({ length: SHEET_LAYOUT.firstDataRow - 1 }, () => []);
  lines[0] = ["Demo dataset: real rows plus invented ones. Written by pnpm run demo; do not edit."];
  lines[SHEET_LAYOUT.headerRow - 1] = [...columns];
  for (const row of rows) lines.push(columns.map((c) => row[c] ?? ""));
  return toCsv(lines);
}

export async function runDemoCli(argv: string[], io: Io): Promise<number> {
  let values: { base?: string; out?: string; help?: boolean };
  try {
    ({ values } = parseArgs({
      args: argv,
      strict: true,
      options: { base: { type: "string" }, out: { type: "string" }, help: { type: "boolean", short: "h", default: false } },
    }));
  } catch (error) {
    io.err(error instanceof Error ? error.message : String(error));
    io.err(DEMO_USAGE);
    return DEMO_EXIT.usage;
  }
  if (values.help) {
    io.out(DEMO_USAGE);
    return DEMO_EXIT.ok;
  }
  if (!values.base || !values.out || path.resolve(values.base) === path.resolve(values.out)) {
    io.err(DEMO_USAGE);
    return DEMO_EXIT.usage;
  }

  const base = await readDatasetDir(values.base);
  if (!base.raw) {
    for (const issue of sortIssues(base.issues, FILE_ORDER)) io.err(formatIssue(issue));
    io.err(`\nThe real dataset in ${values.base} could not be read; nothing was written.`);
    return DEMO_EXIT.invalidData;
  }

  const withData = new Set<string>();
  for (const row of base.raw.projects.rows) {
    const named = row.cells.district_code ? getDistrict(row.cells.district_code) : districtFromProjectId(row.cells.project_id ?? "");
    if (named) withData.add(named.code);
  }
  const generated = generateDemoRows(withData);

  for (const [table, column] of Object.entries(ID_COLUMNS) as [TableName, string][]) {
    const real = new Set(base.raw[table].rows.map((r) => (r.cells[column] ?? "").toLowerCase()));
    const clash = generated[table].find((r) => real.has((r[column] ?? "").toLowerCase()));
    if (clash) {
      io.err(`${fileNameOf(table)}: the real data already uses ${column} "${clash[column]}", which the demo generator needs; nothing was written.`);
      return DEMO_EXIT.invalidData;
    }
  }

  await mkdir(values.out, { recursive: true });
  for (const table of TABLE_NAMES) {
    // The sheet's example rows were dropped on reading; only data rows are copied.
    const rows = [...base.raw[table].rows.map((r) => r.cells), ...generated[table]];
    await writeFile(path.join(values.out, fileNameOf(table)), demoCsv(table, rows), "utf8");
  }
  await writeFile(
    path.join(values.out, DEMO_MARKER_FILE),
    "This directory holds invented demo data next to the real rows. It must never be imported into the production database.\n",
    "utf8",
  );

  const result = await validateDatasetDir(values.out);
  if (!result.ok) {
    for (const issue of sortIssues(result.issues, FILE_ORDER)) io.err(formatIssue(issue));
    io.err(`\n${result.issues.length} problem(s) in the generated dataset. Do not import ${values.out}.`);
    return DEMO_EXIT.invalidData;
  }

  const made = DISTRICTS.filter((d) => !withData.has(d.code)).map((d) => d.code);
  io.out(`Wrote ${values.out}: real data for ${[...withData].join(", ") || "no district"}; invented data for ${made.join(", ") || "no district"}.`);
  for (const table of TABLE_NAMES) {
    io.out(`  ${table.padEnd(16)} ${base.raw[table].rows.length} real + ${generated[table].length} invented`);
  }
  return DEMO_EXIT.ok;
}
