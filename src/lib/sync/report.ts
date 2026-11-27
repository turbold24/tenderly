/**
 * What the sync writes into the sheet's error tab: one status line, then one
 * row per problem with a link straight to the cell to fix.
 */
import { columnLetter, normalizeCell, SHEET_LAYOUT } from "@/lib/import/csv";
import { type ImportIssue, sortIssues } from "@/lib/import/errors";
import { SHEET_TAB, TABLE_NAMES, type TableName, fileNameOf } from "@/lib/import/tables";

export const DEFAULT_ERRORS_TAB = "Импортын алдаа";

export type SyncOutcome =
  | { kind: "invalid"; issues: ImportIssue[] }
  | { kind: "checked" }
  | { kind: "imported" }
  | { kind: "import-failed"; reason: string };

export type ReportContext = {
  now: Date;
  /** Displayed values of each data tab, as pulled (to find a column's letter). */
  tabValues: Partial<Record<TableName, string[][]>>;
  /** sheetId of each data tab, for links. */
  sheetIds: Partial<Record<TableName, number>>;
};

const TABLE_BY_FILE = new Map<string, TableName>(TABLE_NAMES.map((t) => [fileNameOf(t), t]));
const FILE_ORDER = TABLE_NAMES.map(fileNameOf);

export function formatUlaanbaatarTime(now: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ulaanbaatar",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")} ${get("hour")}:${get("minute")}`;
}

/** Text typed into a cell as is: the apostrophe stops Sheets reading it as a formula, number or date. */
const text = (value: string) => `'${value}`;

function columnOf(values: string[][] | undefined, field: string): string | null {
  const header = values?.[SHEET_LAYOUT.headerRow - 1] ?? [];
  const index = header.findIndex((cell) => normalizeCell(cell).toLowerCase() === field);
  return index === -1 ? null : columnLetter(index);
}

function statusLine(outcome: SyncOutcome, when: string): string {
  switch (outcome.kind) {
    case "invalid":
      return `${outcome.issues.length} алдаа олдлоо. Сайт шинэчлэгдээгүй, өмнөх өгөгдөл хэвээр. Шалгасан: ${when} (Улаанбаатар).`;
    case "checked":
      return `Алдаа алга. Зөвхөн шалгасан, сайт шинэчлэгдээгүй. Шалгасан: ${when} (Улаанбаатар).`;
    case "imported":
      return `Алдаа алга. Сайт шинэчлэгдсэн: ${when} (Улаанбаатар).`;
    case "import-failed":
      return `Өгөгдөл зөв боловч сайт шинэчлэгдсэнгүй, өмнөх өгөгдөл хэвээр. Хөгжүүлэгчид хандана уу. Шалгасан: ${when} (Улаанбаатар).`;
  }
}

/** Rows for the error tab, ready for a USER_ENTERED write. */
export function buildReportRows(outcome: SyncOutcome, context: ReportContext): (string | number)[][] {
  const rows: (string | number)[][] = [
    [text("Импортын шалгалт")],
    [text(statusLine(outcome, formatUlaanbaatarTime(context.now)))],
    [
      text(
        outcome.kind === "invalid"
          ? "Доорх нүд бүрийг засаад sync-ийг дахин ажиллуулна уу. Энэ tab-ыг sync бүр дахин бичдэг тул энд юм бүү бичээрэй."
          : "Энэ tab-ыг sync бүр дахин бичдэг тул энд юм бүү бичээрэй.",
      ),
    ],
  ];
  if (outcome.kind === "import-failed") rows.push([text(outcome.reason)]);
  if (outcome.kind !== "invalid") return rows;

  rows.push([], ["Tab", "Мөр", "Багана", "Нүд", "Алдаа"].map(text));
  for (const issue of sortIssues(outcome.issues, FILE_ORDER)) {
    const table = TABLE_BY_FILE.get(issue.file);
    const tab = table ? SHEET_TAB[table] : issue.file;
    const letter = table && issue.field ? columnOf(context.tabValues[table], issue.field) : null;
    const sheetId = table ? context.sheetIds[table] : undefined;

    let cell: string = "";
    if (issue.row !== null) {
      const ref = `${letter ?? "A"}${issue.row}`;
      cell =
        sheetId === undefined
          ? text(`${tab}!${ref}`)
          : `=HYPERLINK("#gid=${sheetId}&range=${ref}", "${tab}!${ref}")`;
    }
    rows.push([text(tab), issue.row ?? "", text(issue.field ?? ""), cell, text(issue.message)]);
  }
  return rows;
}
