import { describe, expect, it } from "vitest";
import { columnLetter, normalizeCell, parseCsvText } from "@/lib/import/csv";

const COLUMNS = ["id", "name", "amount"] as const;

function parse(text: string) {
  return parseCsvText("things.csv", text, COLUMNS);
}

describe("parseCsvText", () => {
  it("numbers rows like the spreadsheet: header is row 1", () => {
    const { table, issues } = parse("id,name,amount\nA,Alpha,1\nB,Beta,2\n");
    expect(issues).toEqual([]);
    expect(table!.rows.map((r) => r.rowNumber)).toEqual([2, 3]);
    expect(table!.rows[1]!.cells).toEqual({ id: "B", name: "Beta", amount: "2" });
  });

  it("skips blank rows but keeps counting them", () => {
    const { table } = parse("id,name,amount\nA,Alpha,1\n,,\n\nB,Beta,2\n");
    expect(table!.rows.map((r) => r.rowNumber)).toEqual([2, 5]);
  });

  it("counts a quoted multi-line cell as one row", () => {
    const { table } = parse('id,name,amount\nA,"line one\nline two",1\nB,Beta,2\n');
    expect(table!.rows.map((r) => r.rowNumber)).toEqual([2, 3]);
    expect(table!.rows[0]!.cells.name).toBe("line one\nline two");
  });

  it("accepts columns in any order and header case, and a UTF-8 BOM", () => {
    const { table, issues } = parse("﻿Amount,ID,Name\n5,A,Alpha\n");
    expect(issues).toEqual([]);
    expect(table!.rows[0]!.cells).toEqual({ id: "A", name: "Alpha", amount: "5" });
  });

  it("ignores columns starting with _", () => {
    const { table, issues } = parse("id,name,amount,_notes\nA,Alpha,1,ask Bat\n");
    expect(issues).toEqual([]);
    expect(table!.rows[0]!.cells).not.toHaveProperty("_notes");
  });

  it("reports missing, unknown and duplicate columns on row 1", () => {
    const { table, issues } = parse("id,nmae,id\nA,Alpha,A\n");
    expect(table).toBeNull();
    expect(issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ row: 1, message: expect.stringMatching(/unknown column "nmae" \(column B\)/) }),
        expect.objectContaining({ row: 1, message: 'column "id" appears more than once' }),
        expect.objectContaining({ row: 1, message: 'missing column "name"' }),
        expect.objectContaining({ row: 1, message: 'missing column "amount"' }),
      ]),
    );
  });

  it("reports an empty file", () => {
    const { table, issues } = parse("");
    expect(table).toBeNull();
    expect(issues[0]!.message).toMatch(/is empty/);
  });

  it("reports data in a column without a name", () => {
    const { issues } = parse("id,name,amount,\nA,Alpha,1,oops\n");
    expect(issues).toEqual([
      expect.objectContaining({ row: 1, message: "column D has data but no column name in row 1" }),
    ]);
  });

  it("ignores trailing empty columns without a name", () => {
    const { issues } = parse("id,name,amount,,\nA,Alpha,1,,\n");
    expect(issues).toEqual([]);
  });

  it("reports a row with more cells than columns", () => {
    const { issues } = parse("id,name,amount\nA,Alpha,1,extra\n");
    expect(issues).toEqual([
      expect.objectContaining({ row: 2, message: "has a value in column D, which has no column name" }),
    ]);
  });

  it("reports malformed CSV", () => {
    const { table, issues } = parse('id,name,amount\nA,"unclosed,1\n');
    expect(table).toBeNull();
    expect(issues[0]!.message).toMatch(/could not be read as CSV/);
  });
});

describe("normalizeCell", () => {
  it("trims, removes invisible characters and converts non-breaking spaces", () => {
    expect(normalizeCell("  P001​ ")).toBe("P001");
    expect(normalizeCell("1 250 000")).toBe("1 250 000");
  });

  it("normalizes Unicode composition", () => {
    const decomposed = "Ӱ"; // У + combining diaeresis
    expect(normalizeCell(decomposed)).toBe("Ӱ"); // Ӱ
  });
});

describe("columnLetter", () => {
  it("matches spreadsheet column letters", () => {
    expect([0, 1, 25, 26, 27, 51, 52].map(columnLetter)).toEqual(["A", "B", "Z", "AA", "AB", "AZ", "BA"]);
  });
});
