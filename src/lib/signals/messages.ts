/**
 * Page wording for signals, built from a stored signal's ruleId, status and
 * inputs. Rules store facts; the words live here so they can be changed
 * without re-importing.
 *
 * possibly-overdue's wording was agreed with the PM: it states only that the
 * end date has passed and no handover document was found, and never says or
 * implies that the work is late or unfinished. The other rules' wording is
 * added with the pages (Step 3).
 */
import type { SignalStatus } from "@/generated/prisma/enums";
import type { Json } from "./types";

export const POSSIBLY_OVERDUE_TEXT = {
  fired: "Гэрээний хугацаа дууссан, хүлээлцсэн баримт олдоогүй",
  endDate: (date: string) => `Гэрээний дуусах огноо: ${date}`,
  extendedEndDate: (date: string, original: string) =>
    `Гэрээний сунгасан дуусах огноо: ${date} (анхны огноо ${original})`,
  fundedAfterEnd: (reportDates: string[]) =>
    `Гэрээний хугацаа дууссанаас хойш санхүүжилт олгогдсон (тайлан: ${reportDates.join(", ")})`,
} as const;

export type SignalText = {
  /** One-line message, or null when this rule/status has no wording yet. */
  message: string | null;
  /** Supporting facts, one per line. */
  details: string[];
};

type StoredSignal = { ruleId: string; status: SignalStatus; inputs: Json };

export function describeSignal(signal: StoredSignal): SignalText {
  if (signal.ruleId === "possibly-overdue" && signal.status === "FIRED") {
    return describePossiblyOverdue(signal.inputs);
  }
  return { message: null, details: [] };
}

function describePossiblyOverdue(inputs: Json): SignalText {
  const details: string[] = [];
  for (const contract of arrayField(inputs, "contracts")) {
    if (stringField(contract, "status") !== "FIRED") continue;
    const end = stringField(contract, "endDate");
    const extended = stringField(contract, "extendedEndDate");
    if (extended && end) details.push(POSSIBLY_OVERDUE_TEXT.extendedEndDate(extended, end));
    else if (end) details.push(POSSIBLY_OVERDUE_TEXT.endDate(end));
    const reportDates = arrayField(contract, "fundingReportsAfterEnd")
      .map((r) => stringField(r, "reportDate"))
      .filter((d): d is string => d !== null);
    if (reportDates.length > 0) details.push(POSSIBLY_OVERDUE_TEXT.fundedAfterEnd(reportDates));
  }
  return { message: POSSIBLY_OVERDUE_TEXT.fired, details };
}

function isObject(value: Json | undefined): value is { [key: string]: Json } {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function arrayField(value: Json, key: string): Json[] {
  const field = isObject(value) ? value[key] : undefined;
  return Array.isArray(field) ? field : [];
}

function stringField(value: Json, key: string): string | null {
  const field = isObject(value) ? value[key] : undefined;
  return typeof field === "string" ? field : null;
}
