/** Display formatting shared by the pages. Dates are shown as YYYY-MM-DD, like the sources. */
import { formatIsoDate } from "@/lib/dates";

/** 298000000n → "298,000,000 ₮" */
export function formatMnt(amount: bigint): string {
  const negative = amount < 0n;
  const digits = (negative ? -amount : amount).toString();
  const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${negative ? "-" : ""}${grouped} ₮`;
}

/** Amount stored as text in signal inputs ("298000000") → "298,000,000 ₮". */
export function formatMntText(amount: string): string {
  return /^-?\d+$/.test(amount) ? formatMnt(BigInt(amount)) : amount;
}

export function formatDate(date: Date | null | undefined): string | null {
  return date ? formatIsoDate(date) : null;
}

/** 93.8 → "93.8%", 100 → "100%" */
export function formatPercent(value: number): string {
  return `${Number.isInteger(value) ? value : value.toFixed(1)}%`;
}
