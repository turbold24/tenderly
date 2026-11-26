import { describe, expect, it } from "vitest";
import { columnLetter, normalizeCell, parseCsvText } from "@/lib/import/csv";
import { sheetCsv } from "./helpers";

const COLUMNS = ["id", "name", "amount"] as const;
const EXAMPLE = ["ЖИШЭЭ-1", "ЖИШЭЭ нэр", "1"];

function parse(text: string) {
  return parseCsvText("things.csv", text, COLUMNS, "id");
}

describe("parseCsvText: Google Sheets layout", () => {
  it("reads the header from row 5, ignores rows 1–4 and 6, and numbers rows like the sheet", () => {
    const { table, issues } = parse(sheetCsv([...COLUMNS], [EXAMPLE, ["A", "Alpha", "1"], ["B", "Beta", "2"]]));
    expect(issues).toEqual([]);
    expect(table!.rows.map((r) => r.rowNumber)).toEqual([8, 9]);
    expect(table!.rows[1]!.cells).toEqual({ id: "B", name: "Beta", amount: "2" });
  });

  it("skips ЖИШЭЭ example rows anywhere from row 7 on, and reports them", () => {
    const rows = [EXAMPLE, ["A", "Alpha", "1"], ["ЖИШЭЭ-2", "Another example", "2"]];
    const { table, issues } = parse(sheetCsv([...COLUMNS], rows));
    expect(issues).toEqual([]);
    expect(table!.rows.map((r) => r.cells.id)).toEqual(["A"]);
    expect(table!.exampleRows).toEqual([7, 9]);
  });

  it("decides example rows by the table's own key column only", () => {
    // A real row that merely mentions ЖИШЭЭ in another column is kept, so a
    // wrong reference is reported later instead of silently dropped.
    const { table } = parse(sheetCsv([...COLUMNS], [EXAMPLE, ["A", "ЖИШЭЭ нэр", "1"]]));
    expect(table!.rows.map((r) => r.cells.id)).toEqual(["A"]);
  });

  it("refuses real data on row 7, the example row", () => {
    const { issues } = parse(sheetCsv([...COLUMNS], [["A", "Alpha", "1"]]));
    expect(issues).toEqual([
      expect.objectContaining({ row: 7, field: "id", message: expect.stringMatching(/row 7 is reserved.*from row 8/) }),
    ]);
  });

  it("accepts a blank row 7 and a tab with no data rows at all", () => {
    expect(parse(sheetCsv([...COLUMNS], [["", "", ""], ["A", "Alpha", "1"]])).table!.rows).toHaveLength(1);
    const empty = parse(sheetCsv([...COLUMNS], []));
    expect(empty.issues).toEqual([]);
    expect(empty.table!.rows).toEqual([]);
  });

  it("skips blank rows but keeps counting them", () => {
    const { table } = parse(sheetCsv([...COLUMNS], [EXAMPLE, ["A", "Alpha", "1"], ["", "", ""], ["B", "Beta", "2"]]));
    expect(table!.rows.map((r) => r.rowNumber)).toEqual([8, 10]);
  });

  it("explains when rows above the header were deleted", () => {
    const stripped = "id,name,amount\nA,Alpha,1\n";
    const { table, issues } = parse(stripped);
    expect(table).toBeNull();
    expect(issues[0]).toMatchObject({ row: 5, message: expect.stringMatching(/column names are on row 1, but they must be on row 5/) });
  });

  it("reports a file without any header", () => {
    const { issues } = parse("just,some\ntext,here\n");
    expect(issues[0]!.message).toMatch(/row 5 must contain the column names/);
  });

  it("counts a quoted multi-line cell as one row", () => {
    const { table } = parse(sheetCsv([...COLUMNS], [EXAMPLE, ["A", "line one\nline two", "1"], ["B", "Beta", "2"]]));
    expect(table!.rows.map((r) => r.rowNumber)).toEqual([8, 9]);
    expect(table!.rows[0]!.cells.name).toBe("line one\nline two");
  });

  it("accepts columns in any order and header case, and a UTF-8 BOM", () => {
    const { table, issues } = parse("﻿" + sheetCsv(["Amount", "ID", "Name"], [["1", "ЖИШЭЭ-1", "x"], ["5", "A", "Alpha"]]));
    expect(issues).toEqual([]);
    expect(table!.rows[0]!.cells).toEqual({ id: "A", name: "Alpha", amount: "5" });
  });

  it("ignores columns starting with _", () => {
    const { table, issues } = parse(sheetCsv(["id", "name", "amount", "_notes"], [[...EXAMPLE, ""], ["A", "Alpha", "1", "ask Bat"]]));
    expect(issues).toEqual([]);
    expect(table!.rows[0]!.cells).not.toHaveProperty("_notes");
  });

  it("reports unknown, duplicate and missing columns on row 5", () => {
    const { table, issues } = parse(sheetCsv(["id", "nmae", "id"], []));
    expect(table).toBeNull();
    expect(issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ row: 5, message: expect.stringMatching(/unknown column "nmae" \(column B\)/) }),
        expect.objectContaining({ row: 5, message: 'column "id" appears more than once' }),
        expect.objectContaining({ row: 5, message: 'missing column "name"' }),
        expect.objectContaining({ row: 5, message: 'missing column "amount"' }),
      ]),
    );
  });

  it("reports data in a column without a name, but not text in rows 1–4 or 6", () => {
    const ok = parse(sheetCsv(["id", "name", "amount", ""], [[...EXAMPLE, ""]], ["a", "b", "c", "a description"]));
    expect(ok.issues).toEqual([]);

    const { issues } = parse(sheetCsv(["id", "name", "amount", ""], [[...EXAMPLE, ""], ["A", "Alpha", "1", "oops"]]));
    expect(issues).toEqual([
      expect.objectContaining({ row: 5, message: "column D has data but no column name in row 5" }),
    ]);
  });

  it("reports a row with more cells than columns", () => {
    const { issues } = parse(sheetCsv([...COLUMNS], [EXAMPLE]) + "A,Alpha,1,extra\n");
    expect(issues).toEqual([
      expect.objectContaining({ row: 8, message: "has a value in column D, which has no column name" }),
    ]);
  });

  it("reports malformed CSV", () => {
    const { table, issues } = parse(sheetCsv([...COLUMNS], [EXAMPLE]) + 'A,"unclosed,1\n');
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

describe("parseCsvText: optional columns", () => {
  it("reads a missing optional column as blank and still requires the others", () => {
    const text = sheetCsv(["id", "name"], [["ЖИШЭЭ-1", "ЖИШЭЭ нэр"], ["A", "Alpha"]]);
    const optional = parseCsvText("things.csv", text, COLUMNS, "id", ["amount"]);
    expect(optional.issues).toEqual([]);
    expect(optional.table!.rows[0]!.cells).toEqual({ id: "A", name: "Alpha", amount: "" });
    expect(parseCsvText("things.csv", text, COLUMNS, "id", ["name"]).issues.map((i) => i.message)).toEqual([
      'missing column "amount"',
    ]);
  });
});
