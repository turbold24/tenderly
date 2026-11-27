/**
 * zod schemas for single CSV cells. Every cell arrives as a string that has
 * already been normalized by `normalizeCell` (trimmed, NFC, no invisible
 * characters). An empty string means the cell was left blank.
 *
 * Messages are written to be read by the person filling in the sheet; they
 * are printed after "<file> row <n>, <column>:".
 */
import { z } from "zod";
import { parseIsoDate } from "@/lib/dates";
import { type AmountText, parseAmountText } from "./amount";
import { EXAMPLE_PREFIX } from "./tables";

const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;
const COMPANY_REGISTER = /^\d{7}$/;
// Mongolian personal register numbers: two Cyrillic letters + 8 digits.
const PERSONAL_REGISTER = /^[А-ЯЁӨҮа-яёөү]{2}\s*\d{8}$/;

const MIN_YEAR = 1990;
const MAX_YEAR = 2100;

function fail(ctx: z.RefinementCtx, message: string): never {
  ctx.addIssue({ code: "custom", message });
  return z.NEVER as never;
}

const REQUIRED = "is required";

export const requiredText = () => z.string().min(1, REQUIRED);

export const optionalText = () => z.string().transform((s) => (s === "" ? null : s));

function parseIdCell(s: string, ctx: z.RefinementCtx): string {
  if (s.startsWith(EXAMPLE_PREFIX)) {
    // Only reachable for a reference: rows whose own ID is ЖИШЭЭ were skipped.
    return fail(ctx, `"${s}" is a ${EXAMPLE_PREFIX} example ID; example rows are never imported, so point to a real row`);
  }
  if (!ID_PATTERN.test(s)) {
    return fail(
      ctx,
      `may only contain Latin letters, digits, '-' and '_', with no spaces, e.g. BZD-2026-001 (got "${s}")`,
    );
  }
  return s;
}

export const idField = () =>
  z.string().transform((s, ctx) => (s === "" ? fail(ctx, REQUIRED) : parseIdCell(s, ctx)));

export const optionalIdField = () =>
  z.string().transform((s, ctx) => (s === "" ? null : parseIdCell(s, ctx)));

/** Enum values are matched case-insensitively and stored in upper case. */
export function enumField<V extends string>(enumObject: Record<string, V>) {
  const values: readonly string[] = Object.values(enumObject);
  return z.string().transform((s, ctx): V => {
    if (s === "") return fail(ctx, `is required; use one of: ${values.join(", ")}`);
    const upper = s.toUpperCase();
    if (!values.includes(upper)) {
      return fail(ctx, `must be one of: ${values.join(", ")} (got "${s}")`);
    }
    return upper as V;
  });
}

/**
 * A dropdown whose blank cell means "not known": it becomes `blankValue`
 * (for example UNKNOWN, UNVERIFIED or NOT_SEARCHED), never something stronger.
 */
export function enumFieldOr<V extends string>(enumObject: Record<string, V>, blankValue: V) {
  const values: readonly string[] = Object.values(enumObject);
  return z.string().transform((s, ctx): V => {
    if (s === "") return blankValue;
    const upper = s.toUpperCase();
    if (!values.includes(upper)) {
      return fail(ctx, `must be one of: ${values.join(", ")} (got "${s}")`);
    }
    return upper as V;
  });
}

export function optionalEnumField<V extends string>(enumObject: Record<string, V>) {
  const values: readonly string[] = Object.values(enumObject);
  return z.string().transform((s, ctx): V | null => {
    if (s === "") return null;
    const upper = s.toUpperCase();
    if (!values.includes(upper)) {
      return fail(ctx, `must be empty or one of: ${values.join(", ")} (got "${s}")`);
    }
    return upper as V;
  });
}

function parseDateCell(s: string, ctx: z.RefinementCtx): Date {
  const date = parseIsoDate(s);
  if (!date) {
    return fail(ctx, `must be a date written as YYYY-MM-DD, e.g. 2026-03-15 (got "${s}")`);
  }
  const year = date.getUTCFullYear();
  if (year < MIN_YEAR || year > MAX_YEAR) {
    return fail(ctx, `year must be between ${MIN_YEAR} and ${MAX_YEAR} (got "${s}")`);
  }
  return date;
}

export const dateField = () =>
  z.string().transform((s, ctx) => (s === "" ? fail(ctx, REQUIRED) : parseDateCell(s, ctx)));

export const optionalDateField = () =>
  z.string().transform((s, ctx) => (s === "" ? null : parseDateCell(s, ctx)));

const CLOCK = /^(\d{1,2}):(\d{2})$/;

/** "9:05" or "09:05" as minutes after midnight; null for anything that is not a time of day. */
export function parseClock(text: string): number | null {
  const m = CLOCK.exec(text);
  if (!m) return null;
  const [hours, minutes] = [Number(m[1]), Number(m[2])];
  return hours > 23 || minutes > 59 ? null : hours * 60 + minutes;
}

/** A time of day, stored as "HH:MM". Blank means not known. */
export const optionalTimeField = () =>
  z.string().transform((s, ctx): string | null => {
    if (s === "") return null;
    const minutes = parseClock(s);
    if (minutes === null) return fail(ctx, `must be a time written as HH:MM on a 24-hour clock, e.g. 10:30 (got "${s}")`);
    return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
  });

/**
 * A date and a time of day, "YYYY-MM-DD HH:MM", as the wall clock in
 * Ulaanbaatar read. Kept as if it were UTC, the way date-only cells are, so
 * it can be set against another cell of the same sheet without a time zone.
 */
export const optionalDateTimeField = () =>
  z.string().transform((s, ctx): Date | null => {
    if (s === "") return null;
    const [datePart, timePart, ...rest] = s.split(/[ T]+/);
    const minutes = timePart === undefined || rest.length > 0 ? null : parseClock(timePart);
    if (datePart === undefined || minutes === null) {
      return fail(ctx, `must be a date and a time written as YYYY-MM-DD HH:MM, e.g. 2026-03-15 10:00 (got "${s}")`);
    }
    const date = parseDateCell(datePart, ctx);
    return new Date(date.getTime() + minutes * 60_000);
  });

function parseIntCell(s: string, ctx: z.RefinementCtx, min: number, max: number): number {
  if (!/^\d+$/.test(s)) return fail(ctx, `must be a whole number (got "${s}")`);
  const n = Number(s);
  if (n < min || n > max) return fail(ctx, `must be between ${min} and ${max} (got "${s}")`);
  return n;
}

export const intField = (min: number, max: number) =>
  z.string().transform((s, ctx) => (s === "" ? fail(ctx, REQUIRED) : parseIntCell(s, ctx, min, max)));

export const optionalIntField = (min: number, max: number) =>
  z.string().transform((s, ctx) => (s === "" ? null : parseIntCell(s, ctx, min, max)));

export const yearField = () => intField(MIN_YEAR, MAX_YEAR);

/** 0–100, decimals allowed, a trailing "%" is accepted. */
export const percentField = () =>
  z.string().transform((s, ctx) => {
    if (s === "") return fail(ctx, REQUIRED);
    const text = s.replace(/\s*%$/, "");
    if (!/^\d+(?:\.\d+)?$/.test(text)) {
      return fail(ctx, `must be a number from 0 to 100, e.g. 85 or 87.5 (got "${s}")`);
    }
    const n = Number(text);
    if (n > 100) return fail(ctx, `must not be more than 100 (got "${s}")`);
    return n;
  });

/** Amount cell: format is checked here, unit conversion happens per row. */
export const amountField = () =>
  z.string().transform((s, ctx): AmountText => {
    const parsed = parseAmountText(s);
    return parsed.ok ? parsed.value : fail(ctx, parsed.reason);
  });

export const optionalAmountField = () =>
  z.string().transform((s, ctx): AmountText | null => {
    if (s === "") return null;
    const parsed = parseAmountText(s);
    return parsed.ok ? parsed.value : fail(ctx, parsed.reason);
  });

/** Optional decimal number (used for coordinates). */
export const optionalDecimalField = () =>
  z.string().transform((s, ctx) => {
    if (s === "") return null;
    if (!/^-?\d+(?:\.\d+)?$/.test(s)) {
      return fail(ctx, `must be a decimal number with a dot, e.g. 47.9185 (got "${s}")`);
    }
    return Number(s);
  });

/** TRUE / FALSE (what a Google Sheets checkbox exports). Blank means FALSE. */
export const booleanField = () =>
  z.string().transform((s, ctx) => {
    if (s === "") return false;
    const upper = s.toUpperCase();
    if (upper === "TRUE") return true;
    if (upper === "FALSE") return false;
    return fail(ctx, `must be TRUE or FALSE (got "${s}")`);
  });

/**
 * TRUE / FALSE where blank means "not known" rather than FALSE: a dropdown in
 * the sheet, not a checkbox, because an unticked checkbox cannot say which.
 */
export const optionalBooleanField = () =>
  z.string().transform((s, ctx): boolean | null => {
    if (s === "") return null;
    const upper = s.toUpperCase();
    if (upper === "TRUE") return true;
    if (upper === "FALSE") return false;
    return fail(ctx, `must be TRUE, FALSE or blank for "not known" (got "${s}")`);
  });

function parseUrlCell(s: string, ctx: z.RefinementCtx): string {
  let url: URL;
  try {
    url = new URL(s);
  } catch {
    return fail(ctx, `must be a full web address starting with https:// (got "${s}")`);
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return fail(ctx, `must start with https:// or http:// (got "${s}")`);
  }
  return s;
}

export const urlField = () =>
  z.string().transform((s, ctx) => (s === "" ? fail(ctx, REQUIRED) : parseUrlCell(s, ctx)));

export const optionalUrlField = () =>
  z.string().transform((s, ctx) => (s === "" ? null : parseUrlCell(s, ctx)));

export const optionalSha256Field = () =>
  z.string().transform((s, ctx) => {
    if (s === "") return null;
    if (!/^[0-9a-fA-F]{64}$/.test(s)) {
      return fail(ctx, `must be 64 hexadecimal characters (got "${s}")`);
    }
    return s.toLowerCase();
  });

/**
 * A company's 7-digit state register number, or blank when the source does
 * not give it (tender.gov.mn result tables and OpenDataLab list names only).
 * We store data about companies only, so anything that looks like an
 * individual's register number is rejected outright.
 */
export const optionalCompanyRegisterField = () =>
  z.string().transform((s, ctx) => {
    if (s === "") return null;
    if (PERSONAL_REGISTER.test(s)) {
      return fail(
        ctx,
        "looks like a personal register number of an individual; only companies may be recorded",
      );
    }
    if (!COMPANY_REGISTER.test(s)) {
      return fail(ctx, `must be a company's 7-digit register number (got "${s}")`);
    }
    return s;
  });

/** The same, where the row is worthless without it (the blacklist is keyed on it). */
export const companyRegisterField = () =>
  z.string().transform((s, ctx): string => {
    if (s === "") return fail(ctx, "is required");
    if (PERSONAL_REGISTER.test(s)) {
      return fail(
        ctx,
        "looks like a personal register number of an individual; only companies may be recorded",
      );
    }
    if (!COMPANY_REGISTER.test(s)) {
      return fail(ctx, `must be a company's 7-digit register number (got "${s}")`);
    }
    return s;
  });
