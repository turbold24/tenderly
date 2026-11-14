/**
 * A problem found while reading or validating an import directory.
 * `row` is the spreadsheet row number (the header is row 1), so it matches
 * what the person filling in the Google Sheet sees.
 */
export type ImportIssue = {
  file: string;
  row: number | null;
  field: string | null;
  message: string;
};

export function formatIssue(issue: ImportIssue): string {
  const where = [issue.file];
  if (issue.row !== null) where.push(`row ${issue.row}`);
  const location = where.join(" ");
  return issue.field === null
    ? `${location}: ${issue.message}`
    : `${location}, ${issue.field}: ${issue.message}`;
}

/** Stable order for printing: by file order given, then row, then field. */
export function sortIssues(issues: ImportIssue[], fileOrder: readonly string[]): ImportIssue[] {
  const rank = (file: string) => {
    const i = fileOrder.indexOf(file);
    return i === -1 ? Number.MAX_SAFE_INTEGER : i;
  };
  return [...issues].sort(
    (a, b) =>
      rank(a.file) - rank(b.file) ||
      (a.row ?? 0) - (b.row ?? 0) ||
      (a.field ?? "").localeCompare(b.field ?? ""),
  );
}
