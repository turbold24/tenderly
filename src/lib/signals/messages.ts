/**
 * Page wording for signals, built from a stored signal's ruleId, status and
 * inputs. Rules store facts; the words live here so they can be changed
 * without re-importing. Wording states what the data shows and never says or
 * implies wrongdoing, lateness or unfinished work.
 *
 * possibly-overdue's wording was agreed with the PM (2026-11-14).
 */
import type { SignalStatus } from "@/generated/prisma/enums";
import { formatMntText } from "@/lib/format";
import { REGISTER_BY_NAME_SIGNAL } from "@/lib/labels";
import type { Json } from "./types";

export const POSSIBLY_OVERDUE_TEXT = {
  fired: "Гэрээний хугацаа дууссан, хүлээлцсэн баримт олдоогүй",
  endDate: (date: string) => `Гэрээний дуусах огноо: ${date}`,
  extendedEndDate: (date: string, original: string) =>
    `Гэрээний сунгасан дуусах огноо: ${date} (анхны огноо ${original})`,
  fundedAfterEnd: (reportDates: string[]) =>
    `Гэрээний хугацаа дууссанаас хойш санхүүжилт олгогдсон (тайлан: ${reportDates.join(", ")})`,
} as const;

export const RULE_TITLES: Record<string, string> = {
  "tender-unverified": "Баталгаажсан тендер холбогдоогүй",
  "progress-stale": "Санхүүжилтийн гүйцэтгэлийн сүүлийн тайлан хуучирсан эсвэл байхгүй",
  "weak-competition-near-budget": "Ганц хүчинтэй санал, гэрээний дүн тендерийн төсөвт ойр",
  "possibly-overdue": POSSIBLY_OVERDUE_TEXT.fired,
  "short-bidding-window": "Тендер зарласнаас нээх хүртэлх хугацаа тухайн аргын доод хугацаанаас богино",
  "contract-above-tender-budget": "Гэрээний дүн тендерийн төсөвт өртгөөс их",
  "contract-before-tender-opening": "Гэрээ байгуулсан огноо тендер нээсэн огнооноос өмнө",
  "winner-not-lowest-bid": "Шалгарсан санал хамгийн бага үнэтэй хүчинтэй санал биш",
  "repeat-winner": "Хэд хэдэн төслийн гэрээ авсан, бүртгэгдсэн гэрээний дүнд эзлэх хувь өндөр",
};

export const REASONS: Record<string, string> = {
  no_budget_line: "Төсвийн мөр байхгүй.",
  no_contract: "Гэрээ байхгүй.",
  no_start_date: "Гэрээний эхлэх огноо тодорхойгүй тул ажил эхэлсэн эсэхийг мэдэх боломжгүй.",
  no_tender: "Тендер байхгүй.",
  bid_list_not_complete: "Саналын жагсаалт бүрэн биш, эсвэл бүрэн эсэх нь тодорхойгүй.",
  multiple_contracts: "Нэг тендерт хэд хэдэн гэрээ холбогдсон.",
  ambiguous_contract_link: "Тендерт холбогдоогүй гэрээ байгаа тул аль тендерийнх нь тодорхойгүй.",
  no_tender_budget: "Тендерийн төсөвт өртөг байхгүй.",
  no_end_date: "Гэрээний дуусах огноо байхгүй.",
  no_tender_dates: "Тендер зарласан эсвэл нээсэн огноо байхгүй.",
  no_tender_method: "Тендерийн худалдан авах арга бүртгэгдээгүй.",
  no_method_minimum: "Энэ худалдан авах аргад доод хугацаа тогтоогоогүй тул тооцоогүй.",
  tender_dates_inconsistent: "Тендер нээсэн огноо зарласан огнооноос өмнө бичигдсэн.",
  no_tender_link: "Гэрээ тендертэй холбогдоогүй.",
  no_signed_date: "Гэрээ байгуулсан огноо байхгүй.",
  no_opening_date: "Тендер нээсэн огноо байхгүй.",
  no_winner: "Шалгарсан санал тэмдэглэгдээгүй.",
  multiple_winners: "Нэг тендерт хэд хэдэн санал шалгарсан гэж тэмдэглэгдсэн.",
  bid_price_missing: "Хүчинтэй саналын үнэ дутуу.",
  too_few_contracts: "Бүртгэгдсэн гэрээ цөөн тул эзлэх хувийг тооцоогүй.",
  no_contract_amount: "Бүртгэгдсэн гэрээний нийт дүн тодорхойгүй.",
  supplier_identity_ambiguous:
    "Төстэй нэртэй нийлүүлэгчийн гэрээ бүртгэгдсэн. Нэг компани мөн эсэх нь тодорхойгүй тул тооцоогүй.",
};

export type SignalText = {
  title: string;
  /** The formula with its actual inputs and supporting facts, one per line. */
  lines: string[];
  /** Why the rule could not be computed; null unless NOT_COMPUTABLE. */
  reason: string | null;
};

/** A stored Signal row (reason inside inputs) or a fresh SignalResult (reason beside them). */
export type StoredSignal = { ruleId: string; status: SignalStatus; inputs: Json; reason?: string | null };

export function describeSignal(signal: StoredSignal): SignalText {
  const title = RULE_TITLES[signal.ruleId] ?? signal.ruleId;
  const reasonCode = signal.reason ?? stringField(signal.inputs, "reason");
  const reason =
    signal.status === "NOT_COMPUTABLE" ? (reasonCode ? (REASONS[reasonCode] ?? reasonCode) : null) : null;
  const describe = LINES[signal.ruleId];
  const lines = describe && signal.status !== "NOT_COMPUTABLE" ? describe(signal.inputs, signal.status) : [];
  return { title, lines, reason };
}

const LINES: Record<string, (inputs: Json, status: SignalStatus) => string[]> = {
  "tender-unverified"(inputs, status) {
    const tenders = arrayField(inputs, "tenders");
    const verified = tenders
      .filter((t) => stringField(t, "verificationStatus") === "VERIFIED")
      .map((t) => stringField(t, "tenderId"));
    if (status === "NOT_FIRED") return [`Баталгаажсан тендер: ${verified.join(", ")}`];
    return [
      `Төсвийн мөр: ${numberField(inputs, "budgetLineCount") ?? 0}`,
      tenders.length === 0
        ? "Тендер холбогдоогүй"
        : `Баталгаажсан тендер: 0 (баталгаажаагүй тендер: ${tenders.length})`,
    ];
  },

  "progress-stale"(inputs) {
    const contracts = arrayField(inputs, "contracts");
    if (!contracts.some((c) => stringField(c, "state") === "active")) {
      return ["Ажил эхэлсэн, хүлээлгэн өгөөгүй гэрээ алга."];
    }
    const latest = stringField(inputs, "latestReportDate");
    return [
      `Сүүлийн тайлангийн огноо: ${latest ?? "тайлан байхгүй"}`,
      `Босго огноо: ${stringField(inputs, "staleBefore")} (${numberField(inputs, "staleAfterDays")} хоногийн өмнө)`,
    ];
  },

  "weak-competition-near-budget"(inputs) {
    const threshold = numberField(inputs, "thresholdPercent");
    const tenders = arrayField(inputs, "tenders");
    return tenders.map((t) => {
      const prefix = tenders.length > 1 ? `${stringField(t, "tenderId")}: ` : "";
      const reason = stringField(t, "reason");
      if (stringField(t, "status") === "NOT_COMPUTABLE") {
        return `${prefix}тооцох боломжгүй. ${reason ? (REASONS[reason] ?? reason) : ""}`.trim();
      }
      const valid = numberField(t, "validBidCount");
      const ratio = numberField(t, "ratioPercent");
      const amount = stringField(t, "contractAmountMnt");
      const budget = stringField(t, "tenderBudgetMnt");
      if (ratio === null || amount === null || budget === null) {
        return `${prefix}хүчинтэй санал: ${valid}`;
      }
      const sign = ratio >= (threshold ?? 0) ? "≥" : "<";
      return `${prefix}${formatMntText(amount)} / ${formatMntText(budget)} = ${ratio}% ${sign} ${threshold}% (хүчинтэй санал: ${valid})`;
    });
  },

  "possibly-overdue"(inputs, status) {
    const contracts = arrayField(inputs, "contracts");
    const lines: string[] = [];
    for (const c of contracts) {
      const prefix = contracts.length > 1 ? `${stringField(c, "supplierName")}: ` : "";
      const end = stringField(c, "endDate");
      const extended = stringField(c, "extendedEndDate");
      const handedOver = stringField(c, "handedOverAt");
      const itemStatus = stringField(c, "status");
      if (status === "FIRED" && itemStatus !== "FIRED") continue;
      if (handedOver) {
        lines.push(`${prefix}Хүлээлгэн өгсөн огноо: ${handedOver}`);
        continue;
      }
      if (itemStatus === "NOT_COMPUTABLE") continue;
      if (extended && end) lines.push(prefix + POSSIBLY_OVERDUE_TEXT.extendedEndDate(extended, end));
      else if (end) lines.push(prefix + POSSIBLY_OVERDUE_TEXT.endDate(end));
      const reportDates = arrayField(c, "fundingReportsAfterEnd")
        .map((r) => stringField(r, "reportDate"))
        .filter((d): d is string => d !== null);
      if (reportDates.length > 0) lines.push(prefix + POSSIBLY_OVERDUE_TEXT.fundedAfterEnd(reportDates));
    }
    return lines;
  },

  "short-bidding-window"(inputs) {
    const tenders = arrayField(inputs, "tenders");
    return tenders.map((t) => {
      const prefix = tenders.length > 1 ? `${stringField(t, "tenderId")}: ` : "";
      const workingDays = numberField(t, "workingDays");
      const minimum = numberField(t, "minWorkingDays");
      if (workingDays === null || minimum === null) return prefix + notComputableLine(t);
      const sign = workingDays < minimum ? "<" : "≥";
      return `${prefix}${stringField(t, "publishedAt")} → ${stringField(t, "openedAt")}: ажлын ${workingDays} өдөр ${sign} ажлын ${minimum} өдөр (${stringField(t, "method")})`;
    });
  },

  "contract-above-tender-budget"(inputs) {
    const contracts = arrayField(inputs, "contracts");
    return contracts.map((c) => {
      const prefix = contracts.length > 1 ? `${stringField(c, "supplierName")}: ` : "";
      const amount = stringField(c, "contractAmountMnt");
      const budget = stringField(c, "tenderBudgetMnt");
      const difference = stringField(c, "differenceMnt");
      if (stringField(c, "status") === "NOT_COMPUTABLE" || amount === null || budget === null || difference === null) {
        return prefix + notComputableLine(c);
      }
      const over = BigInt(difference) > 0n;
      const tail = over ? ` (зөрүү ${formatMntText(difference)})` : "";
      return `${prefix}Гэрээ ${formatMntText(amount)} ${over ? ">" : "≤"} тендерийн төсөвт өртөг ${formatMntText(budget)}${tail}`;
    });
  },

  "contract-before-tender-opening"(inputs, status) {
    const contracts = arrayField(inputs, "contracts");
    const lines = contracts.map((c) => {
      const prefix = contracts.length > 1 ? `${stringField(c, "supplierName")}: ` : "";
      const signed = stringField(c, "signedAt");
      const opened = stringField(c, "openedAt");
      if (stringField(c, "status") === "NOT_COMPUTABLE" || signed === null || opened === null) return prefix + notComputableLine(c);
      return `${prefix}Гэрээ байгуулсан: ${signed} ${signed < opened ? "<" : "≥"} тендер нээсэн: ${opened}`;
    });
    if (status === "FIRED") lines.push("Гэрээг өөр тендертэй холбосон эсвэл огноог буруу оруулсан байж болно.");
    return lines;
  },

  "winner-not-lowest-bid"(inputs, status) {
    const tenders = arrayField(inputs, "tenders");
    const lines = tenders.map((t) => {
      const prefix = tenders.length > 1 ? `${stringField(t, "tenderId")}: ` : "";
      const winner = stringField(t, "winnerPriceMnt");
      const lowest = stringField(t, "lowestValidPriceMnt");
      if (stringField(t, "status") === "NOT_COMPUTABLE" || winner === null || lowest === null) return prefix + notComputableLine(t);
      if (BigInt(lowest) < BigInt(winner)) {
        return `${prefix}Шалгарсан: ${stringField(t, "winnerName")} ${formatMntText(winner)} > хамгийн бага хүчинтэй санал: ${stringField(t, "lowestValidName")} ${formatMntText(lowest)}`;
      }
      return `${prefix}Шалгарсан санал ${formatMntText(winner)} нь хүчинтэй ${numberField(t, "validBidCount")} саналаас хамгийн бага үнэтэй`;
    });
    if (status === "FIRED") lines.push("Хамгийн бага үнэ үргэлж шалгаруулах шалгуур биш.");
    return lines;
  },

  "repeat-winner"(inputs) {
    const projects = numberField(inputs, "projectCount") ?? 0;
    const minProjects = numberField(inputs, "minProjects") ?? 0;
    const threshold = numberField(inputs, "thresholdPercent") ?? 0;
    const share = numberField(inputs, "sharePercent");
    const amount = stringField(inputs, "amountMnt");
    const total = stringField(inputs, "totalAmountMnt");
    const lines = [`Гэрээтэй төсөл: ${projects} ${projects >= minProjects ? "≥" : "<"} ${minProjects}`];
    if (share !== null && amount !== null && total !== null) {
      // The rule compares exact integers; the shown share is rounded down.
      const reached = BigInt(amount) * 100n >= BigInt(total) * BigInt(threshold);
      lines.push(
        `${formatMntText(amount)} / ${formatMntText(total)} = ${share}% ${reached ? "≥" : "<"} ${threshold}%`,
        `Хуваарь нь Tenderly-д бүртгэгдсэн ${numberField(inputs, "totalContractCount")} гэрээний нийт дүн, дүүргийн бүх гэрээ биш.`,
      );
    }
    if (isObject(inputs) && inputs.identityByName === true) {
      lines.push("Регистрийн дугаар бүртгэгдээгүй тул гэрээнүүдийг нийлүүлэгчийн нэрээр нэгтгэсэн.");
    }
    if (isObject(inputs) && inputs.registerByName === true) {
      lines.push(REGISTER_BY_NAME_SIGNAL);
    }
    const similar = numberField(inputs, "similarNameContractCount") ?? 0;
    if (similar > 0) lines.push(`Төстэй нэртэй нийлүүлэгчийн гэрээ: ${similar} (энэ тооцоонд ороогүй)`);
    return lines;
  },
};

/**
 * Every source document a signal's shown facts rest on: its evidence rows
 * and any supporting financing reports, in order, without duplicates.
 */
export function signalSourceIds(inputs: Json): string[] {
  const ids = [
    ...arrayField(inputs, "evidence").map((e) => stringField(e, "sourceDocumentId")),
    ...arrayField(inputs, "contracts").flatMap((c) =>
      arrayField(c, "fundingReportsAfterEnd").map((r) => stringField(r, "sourceDocumentId")),
    ),
  ];
  return [...new Set(ids.filter((id): id is string => id !== null))];
}

/** One item of a per-item rule that could not be computed, as a line. */
function notComputableLine(item: Json): string {
  const reason = stringField(item, "reason");
  return `тооцох боломжгүй. ${reason ? (REASONS[reason] ?? reason) : ""}`.trim();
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

function numberField(value: Json, key: string): number | null {
  const field = isObject(value) ? value[key] : undefined;
  return typeof field === "number" ? field : null;
}
