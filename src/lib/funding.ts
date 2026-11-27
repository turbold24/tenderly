/**
 * The paid amount and the year's budget of a financing report.
 *
 * The Progress tab now has `paid_amount` and `year_budget_amount` columns,
 * and `fundingAmounts` prefers them. Until the sheet is filled in they are
 * blank, and it falls back to reading the one fixed Shilen Dans sentence out
 * of the row's `note` — exactly, or not at all; the page then shows the note
 * as written. Nothing is computed or inferred either way, and amounts read
 * from the note must agree with the row's stored percent.
 */

const FUNDING_NOTE =
  /^Санхүүжилтийн гүйцэтгэл \(биет явц биш\): (\d{4}) оны (\d{1,2})-р сарын эцэст тухайн жилийн төсөв (\d{1,3}(?:,\d{3})*)₮-өөс (\d{1,3}(?:,\d{3})*)₮ олгогдсон\.$/;

export type FundingAmounts = {
  /** The report's calendar year; the paid amount is cumulative from its start. */
  year: number;
  yearBudgetMnt: bigint;
  paidMnt: bigint;
};

export function parseFundingNote(note: string | null, percent: number): FundingAmounts | null {
  const [, year, , budgetText, paidText] = note?.trim().match(FUNDING_NOTE) ?? [];
  if (!year || !budgetText || !paidText) return null;
  const yearBudgetMnt = BigInt(budgetText.replace(/,/g, ""));
  const paidMnt = BigInt(paidText.replace(/,/g, ""));
  // percent is stored to one decimal; anything further off is a typo somewhere.
  if (yearBudgetMnt === 0n) return null;
  const share = (Number(paidMnt) / Number(yearBudgetMnt)) * 100;
  if (Math.abs(share - percent) > 0.05 + 1e-9) return null;
  return { year: Number(year), yearBudgetMnt, paidMnt };
}

export type FundingRow = {
  reportDate: Date;
  percent: number;
  note: string | null;
  paidAmountMnt: bigint | null;
  yearBudgetAmountMnt: bigint | null;
};

/**
 * A report's amounts: the typed columns where the sheet has them, else the
 * note sentence. `source` says which, so a page can show where a figure
 * came from.
 */
export function fundingAmounts(row: FundingRow): (FundingAmounts & { source: "columns" | "note" }) | null {
  if (row.paidAmountMnt !== null && row.yearBudgetAmountMnt !== null && row.yearBudgetAmountMnt > 0n) {
    return {
      year: row.reportDate.getUTCFullYear(),
      yearBudgetMnt: row.yearBudgetAmountMnt,
      paidMnt: row.paidAmountMnt,
      source: "columns",
    };
  }
  const fromNote = parseFundingNote(row.note, row.percent);
  return fromNote === null ? null : { ...fromNote, source: "note" };
}
