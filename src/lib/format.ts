/** Display formatting shared by the pages. Dates are shown as YYYY-MM-DD, like the sources. */
import { formatIsoDate } from "@/lib/dates";

/** 298000000n → "298,000,000 ₮" */
export function formatMnt(amount: bigint): string {
  const negative = amount < 0n;
  const digits = (negative ? -amount : amount).toString();
  const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${negative ? "-" : ""}${grouped} ₮`;
}

/**
 * List rows only: 1,060,199,714 → "1.06 тэрбум ₮" (up to two decimals),
 * 363,850,142 → "363.9 сая ₮" (one decimal), trailing zeros dropped. Below a
 * million the full form is already short. Always show the full amount beside
 * it in title and screen-reader text.
 */
export function formatMntCompact(amount: bigint): string {
  const abs = amount < 0n ? -amount : amount;
  const sign = amount < 0n ? "-" : "";
  const value = Number(abs);
  const trim = (n: number, digits: number) => n.toFixed(digits).replace(/\.?0+$/, "");
  const millions = trim(value / 1e6, 1);
  if (value >= 1e9 || Number(millions) >= 1000) return `${sign}${trim(value / 1e9, 2)} тэрбум ₮`;
  if (value >= 1e6) return `${sign}${millions} сая ₮`;
  return formatMnt(amount);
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
