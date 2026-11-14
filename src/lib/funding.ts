/**
 * The paid amount and the year's budget of a financing report. The Progress
 * tab has no columns for them: every Shilen Dans row states them in its
 * `note`, in one fixed sentence. This reads that sentence exactly, or not at
 * all; the page then shows the note as written. Nothing is computed or
 * inferred, and the amounts must agree with the row's stored percent.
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
