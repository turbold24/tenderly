import type { AmountUnit } from "@/generated/prisma/enums";

/** Number of decimal places each unit shifts by when converting to MNT. */
const UNIT_EXPONENT: Record<AmountUnit, number> = {
  MNT: 0,
  THOUSAND_MNT: 3,
  MILLION_MNT: 6,
};

/** An amount cell that has passed the format check, before unit conversion. */
export type AmountText = { raw: string; intDigits: string; fraction: string };

type Result<T> = { ok: true; value: T } | { ok: false; reason: string };

// Either plain digits, or digits grouped by commas in threes; optional dot decimals.
const NUMBER = /^(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?$/;
const CURRENCY_HINT = /₮|төг|tug|mnt|сая|мянга|тэрбум/i;

/**
 * Checks the format of an amount cell. Accepted: "1250000", "1,250,000",
 * "1 250 000", "1250.5". Commas and spaces are thousands separators only;
 * the decimal separator is always a dot.
 */
export function parseAmountText(text: string): Result<AmountText> {
  const raw = text.trim();
  if (raw === "") return { ok: false, reason: "is required" };
  if (CURRENCY_HINT.test(raw)) {
    return {
      ok: false,
      reason: `must contain only the number; choose the unit in the unit column (got "${raw}")`,
    };
  }
  if (raw.startsWith("-")) return { ok: false, reason: `must not be negative (got "${raw}")` };

  const compact = raw.replace(/\s+/g, ",");
  const m = NUMBER.exec(compact);
  if (!m) {
    if (/^\d+,\d{1,2}$/.test(compact)) {
      return {
        ok: false,
        reason: `use a dot for decimals, e.g. 1250.5; commas are only for thousands (got "${raw}")`,
      };
    }
    return {
      ok: false,
      reason: `must be a number like 1250000, 1,250,000 or 1250.5 (got "${raw}")`,
    };
  }
  return { ok: true, value: { raw, intDigits: m[1]!.replaceAll(",", ""), fraction: m[2] ?? "" } };
}

/**
 * Converts to whole MNT with exact integer arithmetic (no floating point).
 * Up to 2 decimal places of tugrik (möngö) are rounded half-up to a whole
 * tugrik; more precision than that is rejected as a likely typo.
 */
export function toMnt(amount: AmountText, unit: AmountUnit): Result<bigint> {
  const shift = UNIT_EXPONENT[unit];
  const wholeDigits = amount.intDigits + amount.fraction.padEnd(shift, "0").slice(0, shift);
  const subTugrik = amount.fraction.slice(shift).replace(/0+$/, "");
  if (subTugrik.length > 2) {
    return {
      ok: false,
      reason: `has too many decimal places for an amount in ${unit} (got "${amount.raw}")`,
    };
  }
  const roundUp = subTugrik.length > 0 && subTugrik[0]! >= "5";
  return { ok: true, value: BigInt(wholeDigits) + (roundUp ? 1n : 0n) };
}

/** parseAmountText + toMnt. */
export function normalizeAmount(text: string, unit: AmountUnit): Result<bigint> {
  const parsed = parseAmountText(text);
  return parsed.ok ? toMnt(parsed.value, unit) : parsed;
}
