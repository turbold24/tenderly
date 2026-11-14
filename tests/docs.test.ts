import { readFileSync, readdirSync } from "node:fs";
import { parse } from "csv-parse/sync";
import { describe, expect, it } from "vitest";
import { TABLE_NAMES, fileNameOf } from "@/lib/import/tables";

/**
 * docs/sheets.md is the PM–developer contract for the Google Sheet export;
 * data/template/ holds the sheet's column headers exported per that contract.
 */
const contract = readFileSync("docs/sheets.md", "utf8");
const TEMPLATE_DIR = "data/template";
const EXPECTED_FILES = TABLE_NAMES.map(fileNameOf).sort();

// The contract skips any row whose key columns start with this marker.
const SAMPLE_MARKER = "ЖИШЭЭ";
const KEY_COLUMNS = ["project_id", "tender_id", "source_document_id", "admin_unit_code"];

describe("docs/sheets.md (contract)", () => {
  it("maps sheet tabs to exactly the CSV files the importer reads", () => {
    // Mapping table rows look like: | `Projects` | `projects.csv` | `Project` | ... |
    const mapped = [...contract.matchAll(/^\| `[^`]+` \| `([a-z_]+\.csv)` \|/gm)].map((m) => m[1]!);
    expect(mapped.sort()).toEqual(EXPECTED_FILES);
  });
});

describe("data/template", () => {
  it("has exactly one CSV per importer table", () => {
    const files = readdirSync(TEMPLATE_DIR).filter((f) => f.endsWith(".csv")).sort();
    expect(files).toEqual(EXPECTED_FILES);
  });

  for (const file of EXPECTED_FILES) {
    describe(file, () => {
      const records: string[][] = parse(readFileSync(`${TEMPLATE_DIR}/${file}`, "utf8"));
      const [header = [], ...rows] = records;

      it("has a header with unique, non-empty snake_case column names", () => {
        expect(header.length).toBeGreaterThan(0);
        for (const name of header) expect(name).toMatch(/^[a-z][a-z0-9_]*$/);
        expect(new Set(header).size).toBe(header.length);
      });

      it("contains only ЖИШЭЭ example rows, never real data", () => {
        const keyIndexes = header.flatMap((name, i) => (KEY_COLUMNS.includes(name) ? [i] : []));
        expect(keyIndexes.length).toBeGreaterThan(0);
        for (const row of rows) {
          const isExample = keyIndexes.some((i) => (row[i] ?? "").startsWith(SAMPLE_MARKER));
          expect(isExample, `row ${JSON.stringify(row)}`).toBe(true);
        }
      });
    });
  }

  // The Step 1 importer still uses its own column names; it is reworked to
  // the contract next, and this check replaces the "todo" then.
  it.todo("importer columns match data/template headers");
});
