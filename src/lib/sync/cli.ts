/**
 * pnpm run sync [--check] [--out=<dir>] [--as-of=YYYY-MM-DD] [--allow-production]
 *
 * Pulls every data tab from the Google Sheet, validates it with the importer,
 * writes the result into the sheet's error tab, and (unless --check) imports.
 * It replaces the manual "download each tab as CSV" step; the importer itself
 * is unchanged and nothing is imported if any tab has an error.
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";
import { type CliEnv, type CliIo, EXIT, runImportCli } from "@/lib/import/cli";
import { formatIssue, sortIssues } from "@/lib/import/errors";
import { validateDatasetDir } from "@/lib/import/read";
import { OPTIONAL_TABLES, SHEET_TAB, TABLE_NAMES, type TableName, fileNameOf } from "@/lib/import/tables";
import { FILE_ORDER } from "@/lib/import/validate";
import { type FetchLike, createSheetsClient, fetchAccessToken, parseServiceAccount } from "./google";
import { DEFAULT_ERRORS_TAB, type SyncOutcome, buildReportRows } from "./report";

export const SYNC_EXIT = { ...EXIT, pullFailed: 4 } as const;

export const SYNC_USAGE = `Usage: pnpm run sync [--check] [--out=<dir>] [--as-of=YYYY-MM-DD] [--allow-production] [--allow-empty]

Pulls the data tabs from the Google Sheet into <dir>, validates them, writes
the result to the sheet's "${DEFAULT_ERRORS_TAB}" tab, then imports them.
Nothing is imported if any tab has an error.

  --check              validate and report only; do not import
  --out=<dir>          where the pulled CSVs are written (default: data/sheets)
  --no-report          do not write the result into the sheet
  --as-of, --allow-production, --allow-empty   passed on to the import

Environment:
  GOOGLE_SHEET_ID               the id in the sheet's URL
  GOOGLE_SERVICE_ACCOUNT_JSON   the service account's JSON key (or its base64);
                                share the sheet with its email as Editor
  SYNC_ERRORS_TAB               name of the error tab (default: ${DEFAULT_ERRORS_TAB})`;

export type SyncEnv = CliEnv & {
  readonly GOOGLE_SHEET_ID?: string;
  readonly GOOGLE_SERVICE_ACCOUNT_JSON?: string;
  readonly SYNC_ERRORS_TAB?: string;
};

export type SyncDeps = {
  fetch: FetchLike;
  runImport: typeof runImportCli;
  now: () => Date;
};

const defaultDeps: SyncDeps = { fetch: (url, init) => fetch(url, init), runImport: runImportCli, now: () => new Date() };

/** CSV text as Google Sheets downloads it: one line per sheet row, so row numbers match. */
export function toCsv(rows: readonly (readonly string[])[]): string {
  const cell = (value: string) => (/[",\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value);
  return rows.map((row) => row.map(cell).join(",")).join("\r\n") + "\r\n";
}

export async function runSyncCli(
  argv: string[],
  env: SyncEnv,
  io: CliIo,
  deps: SyncDeps = defaultDeps,
): Promise<number> {
  let args: ReturnType<typeof parse>;
  try {
    args = parse(argv);
  } catch (error) {
    io.err(error instanceof Error ? error.message : String(error));
    io.err(SYNC_USAGE);
    return SYNC_EXIT.usage;
  }
  if (args.values.help) {
    io.out(SYNC_USAGE);
    return SYNC_EXIT.ok;
  }
  const sheetId = env.GOOGLE_SHEET_ID?.trim();
  const keyText = env.GOOGLE_SERVICE_ACCOUNT_JSON?.trim();
  if (args.positionals.length > 0 || !sheetId || !keyText) {
    if (!sheetId) io.err("GOOGLE_SHEET_ID is not set.");
    if (!keyText) io.err("GOOGLE_SERVICE_ACCOUNT_JSON is not set.");
    io.err(SYNC_USAGE);
    return SYNC_EXIT.usage;
  }

  const outDir = args.values.out ?? "data/sheets";
  const errorsTab = env.SYNC_ERRORS_TAB?.trim() || DEFAULT_ERRORS_TAB;
  const tabValues: Partial<Record<TableName, string[][]>> = {};
  const sheetIds: Partial<Record<TableName, number>> = {};
  let client: ReturnType<typeof createSheetsClient>;
  let errorsTabExists: boolean;

  // ---- pull
  try {
    const token = await fetchAccessToken(parseServiceAccount(keyText), deps.fetch, deps.now());
    client = createSheetsClient(sheetId, token, deps.fetch);
    const tabs = await client.listTabs();
    const byTitle = new Map(tabs.map((t) => [t.title, t.sheetId]));
    errorsTabExists = byTitle.has(errorsTab);

    // An optional tab the sheet does not have yet is skipped, not an error;
    // the importer reads a missing file as a tab with no rows.
    const present = TABLE_NAMES.filter((t) => byTitle.has(SHEET_TAB[t]));
    const missing = TABLE_NAMES.filter((t) => !byTitle.has(SHEET_TAB[t]) && !OPTIONAL_TABLES.has(t));
    if (missing.length > 0) {
      io.err(`The sheet has no tab named: ${missing.map((t) => SHEET_TAB[t]).join(", ")}. Tab names must not be changed.`);
      return SYNC_EXIT.pullFailed;
    }
    const values = await client.readTabs(present.map((t) => SHEET_TAB[t]));
    await mkdir(outDir, { recursive: true });
    for (const [i, table] of present.entries()) {
      tabValues[table] = values[i] ?? [];
      sheetIds[table] = byTitle.get(SHEET_TAB[table]);
      await writeFile(path.join(outDir, fileNameOf(table)), toCsv(tabValues[table]), "utf8");
    }
    const skipped = TABLE_NAMES.filter((t) => !byTitle.has(SHEET_TAB[t]));
    io.out(
      `Pulled ${present.length} tabs from the sheet into ${outDir}.` +
        (skipped.length > 0 ? ` The sheet has no ${skipped.map((t) => SHEET_TAB[t]).join(", ")} tab yet; read as empty.` : ""),
    );
  } catch (error) {
    io.err("Could not read the Google Sheet; nothing was imported.");
    io.err(error instanceof Error ? error.message : String(error));
    return SYNC_EXIT.pullFailed;
  }

  const report = async (outcome: SyncOutcome) => {
    if (args.values["no-report"]) return;
    try {
      if (!errorsTabExists) {
        await client.addTab(errorsTab);
        errorsTabExists = true;
      }
      await client.replaceTab(errorsTab, buildReportRows(outcome, { now: deps.now(), tabValues, sheetIds }));
      io.out(`Wrote the result to the "${errorsTab}" tab.`);
    } catch (error) {
      // The result above still stands; only the copy in the sheet is missing.
      io.err(`Could not write the result to the "${errorsTab}" tab: ${error instanceof Error ? error.message : String(error)}`);
    }
  };

  // ---- validate
  const result = await validateDatasetDir(outDir);
  if (!result.ok) {
    for (const issue of sortIssues(result.issues, FILE_ORDER)) io.err(formatIssue(issue));
    io.err("");
    io.err(`${result.issues.length} problem(s) found. Nothing was imported; the database is unchanged.`);
    await report({ kind: "invalid", issues: result.issues });
    return SYNC_EXIT.invalidData;
  }
  if (args.values.check) {
    io.out("No problems found. --check: nothing was imported.");
    await report({ kind: "checked" });
    return SYNC_EXIT.ok;
  }

  // ---- import
  const importArgs = [outDir];
  if (args.values["as-of"] !== undefined) importArgs.push(`--as-of=${args.values["as-of"]}`);
  if (args.values["allow-production"]) importArgs.push("--allow-production");
  if (args.values["allow-empty"]) importArgs.push("--allow-empty");
  const errors: string[] = [];
  const code = await deps.runImport(importArgs, env, {
    out: io.out,
    err: (line) => {
      errors.push(line);
      io.err(line);
    },
  });
  await report(
    code === SYNC_EXIT.ok
      ? { kind: "imported" }
      : { kind: "import-failed", reason: errors.filter((l) => l.trim() !== "").join(" ") },
  );
  return code;
}

function parse(argv: string[]) {
  return parseArgs({
    args: argv,
    allowPositionals: true,
    strict: true,
    options: {
      check: { type: "boolean", default: false },
      out: { type: "string" },
      "no-report": { type: "boolean", default: false },
      "as-of": { type: "string" },
      "allow-production": { type: "boolean", default: false },
      "allow-empty": { type: "boolean", default: false },
      help: { type: "boolean", short: "h", default: false },
    },
  });
}
