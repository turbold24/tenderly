import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { COLUMNS } from "@/lib/import/schemas";
import { TABLE_NAMES, fileNameOf } from "@/lib/import/tables";

/**
 * docs/sheets.md is the template for the person filling in the Google
 * Sheet; it must list exactly the columns the import expects.
 */
const doc = readFileSync("docs/sheets.md", "utf8");

function documentedColumns(file: string): string[] {
  const start = doc.indexOf(`## \`${file}\``);
  if (start === -1) return [];
  const rest = doc.slice(start + 1);
  const end = rest.search(/\n## |\n---/);
  const section = end === -1 ? rest : rest.slice(0, end);
  // Table rows that start with a lowercase column name: "| `column` | ...".
  // (Enum value tables use upper-case values and are not matched.)
  return [...section.matchAll(/^\| `([a-z][a-z0-9_]*)`\s+\|/gm)].map((m) => m[1]!);
}

describe("docs/sheets.md", () => {
  for (const table of TABLE_NAMES) {
    it(`documents exactly the columns of ${fileNameOf(table)}, in order`, () => {
      expect(documentedColumns(fileNameOf(table))).toEqual([...COLUMNS[table]]);
    });
  }
});
