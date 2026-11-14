import { readFileSync, readdirSync } from "node:fs";
import { parse } from "csv-parse/sync";
import { describe, expect, it } from "vitest";
import { SHEET_LAYOUT } from "@/lib/import/csv";
import { validateDatasetDir } from "@/lib/import/read";
import { COLUMNS } from "@/lib/import/schemas";
import { EXAMPLE_KEY_COLUMN, EXAMPLE_PREFIX, SHEET_TAB, TABLE_NAMES, fileNameOf } from "@/lib/import/tables";
import { TEMPLATE_DIR } from "./helpers";

/**
 * docs/sheets.md is the PM–developer contract for the Google Sheet export;
 * data/template/ holds each tab as downloaded from the sheet.
 */
const contract = readFileSync("docs/sheets.md", "utf8");
const EXPECTED_FILES = TABLE_NAMES.map(fileNameOf).sort();

describe("docs/sheets.md (contract)", () => {
  it("maps each sheet tab to the CSV file the importer reads for it", () => {
    // Mapping table rows look like: | `Projects` | `projects.csv` | `Project` | ... |
    const mapped = [...contract.matchAll(/^\| `([^`]+)` \| `([a-z_]+\.csv)` \|/gm)].map((m) => `${m[1]}→${m[2]}`);
    const expected = TABLE_NAMES.map((t) => `${SHEET_TAB[t]}→${fileNameOf(t)}`);
    expect(mapped.sort()).toEqual(expected.sort());
  });
});

describe("data/template", () => {
  it("has exactly one CSV per importer table", () => {
    const files = readdirSync(TEMPLATE_DIR).filter((f) => f.endsWith(".csv")).sort();
    expect(files).toEqual(EXPECTED_FILES);
  });

  for (const table of TABLE_NAMES) {
    const file = fileNameOf(table);
    describe(file, () => {
      const records: string[][] = parse(readFileSync(`${TEMPLATE_DIR}/${file}`, "utf8"), { relax_column_count: true });

      it("has the importer's columns, in order, on row 5", () => {
        expect(records[SHEET_LAYOUT.headerRow - 1]).toEqual([...COLUMNS[table]]);
      });

      it("contains only ЖИШЭЭ example rows, never real data", () => {
        const header = records[SHEET_LAYOUT.headerRow - 1] ?? [];
        const key = header.indexOf(EXAMPLE_KEY_COLUMN[table]);
        const rows = records.slice(SHEET_LAYOUT.exampleRow - 1).filter((r) => r.some((c) => c.trim() !== ""));
        expect(rows.length).toBeGreaterThan(0);
        for (const row of rows) expect((row[key] ?? "").startsWith(EXAMPLE_PREFIX), JSON.stringify(row)).toBe(true);
      });
    });
  }

  it("is accepted by the importer and imports nothing", async () => {
    const result = await validateDatasetDir(TEMPLATE_DIR);
    expect(result.ok ? [] : result.issues).toEqual([]);
    if (!result.ok) return;
    expect(Object.values(result.dataset).every((rows) => rows.length === 0)).toBe(true);
    expect(result.skippedExampleRows).toBe(12);
  });
});
