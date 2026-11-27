/**
 * pnpm run organizer <dir>
 *
 * Reads the organizer's invitations-YYYY.csv files in <dir> and writes
 * data/organizer/participation.json: who took part in which tender of the
 * district procurement offices. See src/lib/data/organizer.ts for what is
 * kept and why. The output is deterministic: the same files give the same JSON.
 */
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { parse } from "csv-parse/sync";
import { parseInvitationRows } from "../src/lib/data/organizer";

const dir = process.argv[2];
if (!dir) {
  console.error("Usage: pnpm run organizer <dir with invitations-YYYY.csv>");
  process.exit(1);
}

const files = readdirSync(dir)
  .filter((name) => /^invitations-\d{4}\.csv$/.test(name))
  .sort();
if (files.length === 0) {
  console.error(`No invitations-YYYY.csv in ${dir}`);
  process.exit(1);
}

const rows = files.flatMap(
  (name) => parse(readFileSync(join(dir, name)), { columns: true, bom: true, skip_empty_lines: true, relax_column_count: true }) as Record<string, string>[],
);
const invitations = parseInvitationRows(rows);

mkdirSync("data/organizer", { recursive: true });
writeFileSync("data/organizer/participation.json", `${JSON.stringify({ files, invitations }, null, 1)}\n`);

const companies = new Set(invitations.flatMap((i) => i.participants));
console.log(`${rows.length} rows in ${files.length} files → ${invitations.length} invitations, ${companies.size} companies`);
