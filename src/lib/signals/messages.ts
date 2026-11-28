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
import { REGISTER_BY_NAME_BLACKLIST, REGISTER_BY_NAME_SIGNAL } from "@/lib/labels";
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
  "tender-unverified": "Энэ төслийн тендер эх баримтаар нотлогдоогүй",
  "progress-stale": "Санхүүжилтийн гүйцэтгэлийн сүүлийн тайлан хуучирсан эсвэл байхгүй",
  "weak-competition-near-budget": "Ганц хүчинтэй санал, гэрээний дүн тендерийн төсөвт ойр",
  "possibly-overdue": POSSIBLY_OVERDUE_TEXT.fired,
  "short-bidding-window": "Тендер зарласнаас нээх хүртэлх хугацаа тухайн аргын доод хугацаанаас богино",
  "contract-above-tender-budget": "Гэрээний дүн тендерийн төсөвт өртгөөс их",
  "contract-before-tender-opening": "Гэрээ байгуулсан огноо тендер нээсэн огнооноос өмнө",
  "winner-not-lowest-bid": "Шалгарсан саналаас бага үнэтэй санал шалгараагүй",
  "repeat-winner": "Хэд хэдэн төслийн гэрээ авсан, бүртгэгдсэн гэрээний дүнд эзлэх хувь өндөр",
  "long-bidding-window": "Тендер хүлээн авах хугацаа ижил аргын дунджаас хамаагүй урт",
  "funding-before-contract": "Санхүүжилтийн тайлан гэрээ байгуулсан огнооноос өмнө",
  "year-end-tender": "Тендер оны эцсийн саруудад зарлагдсан",
  "non-open-method": "Нээлттэй тендерээс өөр аргаар шалгаруулсан",
  "single-bidder": "Тендерт оролцогч цөөн",
  "most-bidders-eliminated": "Оролцогчдын дийлэнх нь шаардлага хангаагүй гэж хасагдсан",
  "bid-prices-clustered": "Ирүүлсэн саналуудын үнэ хоорондоо хэт ойр",
  "contract-near-tender-budget": "Гэрээний дүн тендерийн төсөвт өртөгт ойр",
  "contract-far-above-supplier-history": "Гэрээний дүн тухайн нийлүүлэгчийн өмнөх хамгийн том гэрээнээс хэд дахин их",
  "supplier-earlier-contract-unfinished": "Нийлүүлэгчийн өмнөх гэрээний хугацаа дууссан ч хүлээлцсэн баримт бүртгэгдээгүй",
  "contract-without-tender": "Гэрээ байгаа ч тендер олдоогүй",
  "tender-opening-not-published": "Тендер нээсэн тухай бүртгэл олдоогүй",
  "funding-without-contract": "Санхүүжилт олгогдсон ч гэрээ олдоогүй",
  "budget-without-tender": "Төсөв батлагдсан ч тендер олдоогүй",
  "long-evaluation": "Тендерийн үнэлгээ хуульд заасан дээд хугацаанаас урт үргэлжилсэн",
  "short-evaluation": "Хэд хэдэн оролцогчтой тендерийг маш богино хугацаанд шалгаруулсан",
  "contract-soon-after-notice": "Шалгаруулалтын мэдэгдлээс хойш хүлээх хугацаа дуусахаас өмнө гэрээ байгуулсан",
  "award-notice-late": "Шалгаруулалтын мэдэгдэл хуулийн хугацаанаас хожуу нийтлэгдсэн",
  "supplier-category-share": "Нэг нийлүүлэгч тухайн ангиллын зардлын өндөр хувийг эзэлсэн",
  "supplier-repeat-in-category": "Нэг захиалагчаас ижил ангилалд давтан шалгарсан",
  "funding-above-contract": "Олгогдсон санхүүжилт гэрээний дүнгээс их",
  "supplier-blacklisted": "Гэрээ байгуулах үед гүйцэтгэгч хар жагсаалтад байсан",
  "contract-during-complaint": "Гомдол шийдвэрлэгдээгүй байхад гэрээ байгуулсан",
  "tender-complaint": "Тендерт гомдол гаргасан",
  "late-document-amendment": "Тендер нээхээс хэдхэн өдрийн өмнө баримт бичгийг өөрчилсөн, хугацааг сунгаагүй",
  "deadline-extended-repeatedly": "Тендер хүлээн авах хугацааг хэд хэдэн удаа сунгасан",
  "evaluation-unextended-over-limit": "Үнэлгээ сунгалтгүйгээр хуулийн хугацаанаас урт үргэлжилсэн",
  "award-notice-not-found": "Шалгаруулалтын мэдэгдлийг хайсан, олдоогүй",
  "retender-after-valid-bids": "Шаардлага хангасан санал ирсэн тендерийг цуцалж, дахин зарласан",
  "young-supplier": "Гүйцэтгэгч компани гэрээ байгуулахаас өмнөхөн үүсгэн байгуулагдсан",
  "contract-supplier-changed": "Гэрээний гүйцэтгэгч өөрчлөгдсөн гэж бүртгэгдсэн",
  "contract-extended-repeatedly": "Гэрээний хугацааг хэд хэдэн удаа сунгасан",
  "late-opening": "Тендерийг хүлээн авах хугацаа дууссанаас хойш 1 цагаас хожуу нээсэн",
  "cancellation-reason-not-found": "Шалгаруулалгүй дууссан тендерийн шалтгааныг хайсан, олдоогүй",
  "award-without-contract": "Тендер шалгарсан ч гэрээг хайсан, олдоогүй",
  "handover-not-found": "Гэрээний хугацаа дууссан, хүлээлцсэн актыг хайсан, олдоогүй",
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
  no_progress_report: "Санхүүжилтийн гүйцэтгэлийн тайлан байхгүй.",
  no_award_date: "Тендер шалгаруулсан огноо бүртгэгдээгүй.",
  award_dates_inconsistent: "Шалгаруулсан огноо нээсэн огнооноос өмнө бичигдсэн.",
  no_notice_date: "Шалгаруулалтын мэдэгдэл нийтэлсэн огноо бүртгэгдээгүй.",
  notice_after_contract: "Мэдэгдлийн огноо гэрээний огнооноос хойш бичигдсэн.",
  notice_before_award: "Мэдэгдлийн огноо шалгаруулсан огнооноос өмнө бичигдсэн.",
  no_category: "Тендерийн ангилал бүртгэгдээгүй.",
  too_few_in_category: "Энэ ангилалд бүртгэгдсэн гэрээ цөөн тул эзлэх хувийг тооцоогүй.",
  no_paid_amount: "Олгогдсон мөнгөн дүн бүртгэгдээгүй тул нийт санхүүжилтийг тооцох боломжгүй.",
  no_blacklist: "Хар жагсаалт бүртгэгдээгүй тул жагсаалтад байгаа эсэхийг хэлэх боломжгүй.",
  no_supplier_register: "Гүйцэтгэгчийн улсын бүртгэлийн дугаар байхгүй. Зөвхөн нэрээр хар жагсаалттай тулгахгүй.",
  complaints_not_searched: "Гомдлын бүртгэлийг шалгаагүй тул гомдол байгаагүй гэж үзэх боломжгүй.",
  no_amendment_date: "Тендерийн баримт бичгийг өөрчилсөн огноо бүртгэгдээгүй.",
  amendment_after_opening: "Баримт бичгийг өөрчилсөн огноо нээсэн огнооноос хойш бичигдсэн.",
  no_extension_count: "Тендер хүлээн авах хугацааг хэдэн удаа сунгасан нь бүртгэгдээгүй.",
  extension_order_unknown:
    "Хугацааг сунгасан бүртгэл байгаа ч өөрчлөлтийн өмнө эсвэл хойно сунгасан нь тодорхойгүй тул тооцоогүй.",
  evaluation_extension_unknown: "Үнэлгээний хугацааг сунгасан эсэх нь бүртгэгдээгүй.",
  award_notice_not_searched: "Шалгаруулалтын мэдэгдлийг хайгаагүй тул нийтлэгдээгүй гэж үзэх боломжгүй.",
  tender_not_awarded: "Тендер шалгарсан гэж бүртгэгдээгүй тул мэдэгдэл гарах ёстой эсэх нь тодорхойгүй.",
  retender_unknown: "Энэ тендер дахин зарласан тендер эсэх нь бүртгэгдээгүй.",
  original_tender_missing: "Дахин зарлахаас өмнөх анхны тендер бүртгэлд алга, эсвэл татгалзсан мөр.",
  no_founding_date: "Компанийн үүсгэн байгуулагдсан огноо бүртгэгдээгүй.",
  founded_after_contract: "Үүсгэн байгуулагдсан огноо гэрээний огнооноос хойш бичигдсэн.",
  supplier_change_unknown: "Гэрээний гүйцэтгэгч өөрчлөгдсөн эсэх нь бүртгэгдээгүй.",
  no_contract_extension_count: "Гэрээний хугацааг хэдэн удаа сунгасан нь бүртгэгдээгүй.",
  no_bid_deadline: "Тендер хүлээн авах эцсийн хугацаа (цагтай) бүртгэгдээгүй.",
  no_opening_time: "Тендер нээсэн цаг бүртгэгдээгүй. Зөвхөн огноогоор нэг цагийн зөрүүг хэлэх боломжгүй.",
  opening_before_deadline: "Нээсэн цаг эцсийн хугацаанаас өмнө бичигдсэн.",
  tender_status_unknown: "Тендерийн төлөв тодорхойгүй.",
  cancellation_reason_not_searched: "Шалтгааныг нийтэлсэн эсэхийг хайгаагүй тул нийтлэгдээгүй гэж үзэх боломжгүй.",
  no_published_date: "Тендер зарласан огноо байхгүй.",
  too_few_same_method: "Ижил аргаар зарласан тендер цөөн тул дундажтай харьцуулаагүй.",
  too_few_bids: "Ирүүлсэн санал цөөн.",
  single_bid: "Үнэтэй санал хоёроос цөөн тул харьцуулах зүйлгүй: энэ үзүүлэлт хамаарахгүй.",
  no_awarded_tender: "Шалгарсан тендер байхгүй.",
  handover_not_searched: "Хүлээлцсэн актыг хайгаагүй тул олдоогүй гэж үзэх боломжгүй.",
  bidder_count_unknown: "Оролцогчийн тоо тодорхойгүй.",
  evaluation_unknown: "Зарим саналын үнэлгээний дүн тодорхойгүй.",
  no_earlier_contract: "Энэ нийлүүлэгчийн өмнөх гэрээ бүртгэгдээгүй.",
  tender_not_searched: "Тендерийг хайгаагүй тул олдоогүй гэж үзэх боломжгүй.",
  contract_not_searched: "Гэрээг хайгаагүй тул олдоогүй гэж үзэх боломжгүй.",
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
    if (status === "NOT_FIRED") return [`Эх баримтаар шалгасан тендер: ${verified.join(", ")}`];
    return [
      `Төсөвт тусгагдсан мөр: ${numberField(inputs, "budgetLineCount") ?? 0}`,
      tenders.length === 0
        ? "Энэ төсөлд хамаарах тендер олдоогүй"
        : `Олдсон тендер: ${tenders.length}. Эх баримттай нь тулгаж шалгаагүй байна`,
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
      const eliminated = stringField(t, "cheaperEliminatedPriceMnt");
      if (BigInt(lowest) >= BigInt(winner) && eliminated !== null) {
        return `${prefix}Шалгарсан: ${stringField(t, "winnerName")} ${formatMntText(winner)} > хасагдсан бага үнэтэй санал: ${stringField(t, "cheaperEliminatedName")} ${formatMntText(eliminated)}`;
      }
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

  "long-bidding-window": perTender((t) => {
    const days = numberField(t, "workingDays");
    const median = numberField(t, "methodMedianDays");
    const ratio = numberField(t, "ratio");
    if (days === null || median === null) return "хугацаа тодорхойгүй";
    return `ажлын ${days} өдөр / ижил аргын дундаж ${median} өдөр = ${ratio} дахин (${numberField(t, "methodTenderCount")} тендерийн дундаж)`;
  }),

  "funding-before-contract"(inputs, status) {
    const signed = stringField(inputs, "earliestSignedAt");
    const before = arrayField(inputs, "reportsBefore")
      .map((r) => stringField(r, "reportDate"))
      .filter((d): d is string => d !== null);
    if (status === "NOT_FIRED") {
      return [`Хамгийн эрт гэрээ: ${signed}`, `Хамгийн эрт тайлан: ${stringField(inputs, "earliestReportDate")}`];
    }
    return [`Хамгийн эрт гэрээ байгуулсан огноо: ${signed}`, `Түүнээс өмнөх тайлан: ${before.join(", ")}`];
  },

  "year-end-tender": perTender((t) => {
    const published = stringField(t, "publishedAt");
    return published === null ? "зарласан огноо байхгүй" : `зарласан огноо: ${published} (${numberField(t, "month")}-р сар)`;
  }),

  "non-open-method": perTender((t) => {
    const method = stringField(t, "method");
    return method === null ? "арга бүртгэгдээгүй" : `худалдан авах арга: ${method}`;
  }),

  "single-bidder": perTender((t) => {
    const count = numberField(t, "bidderCount");
    const from = stringField(t, "countedFrom") === "reported" ? "эх сурвалжид бичсэн" : "бүртгэгдсэн саналаар";
    return count === null ? "оролцогчийн тоо тодорхойгүй" : `оролцогч: ${count} (${from})`;
  }),

  "most-bidders-eliminated": perTender((t) => {
    const eliminated = numberField(t, "eliminatedCount");
    const total = numberField(t, "bidCount");
    return `хасагдсан ${eliminated} / нийт ${total} = ${numberField(t, "eliminatedPercent")}%`;
  }),

  "bid-prices-clustered": perTender((t) => {
    const spread = numberField(t, "spreadPercent");
    return spread === null
      ? "үнийн тархалтыг тооцоогүй"
      : `${numberField(t, "bidCount")} саналын үнийн хэлбэлзлийн коэффициент: ${spread}%`;
  }),

  "contract-near-tender-budget": perContract((c) => {
    const amount = stringField(c, "contractAmountMnt");
    const budget = stringField(c, "tenderBudgetMnt");
    if (amount === null || budget === null) return "тендерийн төсөвт өртөг байхгүй";
    const basis = stringField(c, "basis") === "winning_bid" ? "шалгарсан саналын үнэ " : "";
    return `${basis}${formatMntText(amount)} / ${formatMntText(budget)} = ${numberField(c, "percentOfBudget")}%`;
  }),

  "contract-far-above-supplier-history": perContract((c) => {
    const amount = stringField(c, "contractAmountMnt");
    const largest = stringField(c, "largestEarlierMnt");
    if (amount === null || largest === null) return "өмнөх гэрээ байхгүй";
    return `${formatMntText(amount)} / өмнөх хамгийн том ${formatMntText(largest)} = ${numberField(c, "ratio")} дахин`;
  }),

  "supplier-earlier-contract-unfinished": perContract((c) => {
    const unfinished = arrayField(c, "unfinishedEarlier")
      .map((e) => `${stringField(e, "projectId")} (${stringField(e, "endDate")})`)
      .join(", ");
    if (unfinished === "") return `өмнөх гэрээ: ${numberField(c, "earlierContractCount")}, бүгд хүлээлцсэн`;
    return `хүлээлцсэн баримтгүй өмнөх гэрээ: ${unfinished}`;
  }),

  "contract-without-tender"(inputs) {
    return [
      `Гэрээ: ${numberField(inputs, "contractCount")}`,
      `Тендер: ${numberField(inputs, "tenderCount")}`,
      `Тендерийн хайлт: ${searchText(stringField(inputs, "tenderSearchStatus"))}`,
    ];
  },

  "tender-opening-not-published": perTender(
    (t) => {
      const bidCount = numberField(t, "bidCount") ?? 0;
      const bidList = stringField(t, "bidListStatus") ?? "UNKNOWN";
      if (bidList === "UNKNOWN" && bidCount === 0) return "нээлтийн бүртгэл олдоогүй, нэг ч санал бүртгэгдээгүй";
      return `${BID_LIST_TEXT[bidList] ?? BID_LIST_TEXT.UNKNOWN}, бүртгэгдсэн санал: ${bidCount}`;
    },
  ),

  "funding-without-contract"(inputs) {
    return [
      `Санхүүжилтийн тайлан: ${numberField(inputs, "reportCount")}`,
      `Гэрээ: ${numberField(inputs, "contractCount")}`,
      `Гэрээний хайлт: ${searchText(stringField(inputs, "contractSearchStatus"))}`,
    ];
  },

  "long-evaluation": perTender((t) => {
    const days = numberField(t, "workingDays");
    return days === null
      ? "хугацаа тодорхойгүй"
      : `нээсэн ${stringField(t, "openedAt")} → шалгаруулсан ${stringField(t, "awardedAt")}: ажлын ${days} өдөр (дээд хязгаар ${numberField(t, "limit")})`;
  }),

  "short-evaluation": perTender((t) => {
    const days = numberField(t, "workingDays");
    const bidders = numberField(t, "bidderCount");
    return days === null
      ? `оролцогч: ${bidders}`
      : `${bidders} оролцогчтой тендерийг ажлын ${days} өдөрт шалгаруулсан`;
  }),

  "contract-soon-after-notice": perContract((c) => {
    const days = numberField(c, "workingDays");
    if (days === null) return "хугацааг тооцоогүй";
    return `мэдэгдэл ${stringField(c, "noticePublishedAt")} → гэрээ ${stringField(c, "signedAt")}: ажлын ${days} өдөр < ${numberField(c, "minDays")}`;
  }),

  "award-notice-late": perTender((t) => {
    const days = numberField(t, "workingDays");
    return days === null
      ? "хугацааг тооцоогүй"
      : `шалгаруулсан ${stringField(t, "awardedAt")} → мэдэгдэл ${stringField(t, "noticePublishedAt")}: ажлын ${days} өдөр (хязгаар ${numberField(t, "limit")})`;
  }),

  "supplier-category-share": perContract((c) => {
    const mine = stringField(c, "supplierAmountMnt");
    const total = stringField(c, "categoryTotalMnt");
    if (mine === null || total === null) return "эзлэх хувийг тооцоогүй";
    return `«${stringField(c, "category")}» ангилал, ${numberField(c, "fiscalYear")} он: ${formatMntText(mine)} / ${formatMntText(total)} = ${numberField(c, "sharePercent")}% (${numberField(c, "categoryContractCount")} гэрээнээс)`;
  }),

  "supplier-repeat-in-category": perContract((c) => {
    const count = numberField(c, "contractCount");
    return count === null
      ? "ангиллыг тооцоогүй"
      : `${stringField(c, "procuringEntity")} захиалагчаас «${stringField(c, "category")}» ангилалд ${numberField(c, "fiscalYear")} онд ${count} гэрээ`;
  }),

  "supplier-blacklisted": perContract((c) => {
    const from = stringField(c, "barredFrom");
    if (from === null) return `улсын бүртгэлийн дугаар ${stringField(c, "supplierRegister")}: жагсаалтад алга`;
    const until = stringField(c, "barredUntil") ?? "хугацаа заагаагүй";
    const lines = `хар жагсаалтад ${from} - ${until}, гэрээ ${stringField(c, "signedAt")}`;
    return isObject(c) && c.registerByName === true ? `${lines}. ${REGISTER_BY_NAME_BLACKLIST}` : lines;
  }),

  "contract-during-complaint": perContract((c) => {
    const open = arrayField(c, "complaintsOpenWhenSigned")
      .map((q) => `${stringField(q, "filedAt")} → ${stringField(q, "resolvedAt") ?? "шийдэгдээгүй"}`)
      .join("; ");
    if (open === "") return `гэрээ ${stringField(c, "signedAt")}: шийдэгдээгүй гомдол байгаагүй`;
    return `гэрээ ${stringField(c, "signedAt")}, тухайн үед хүлээгдэж байсан гомдол: ${open}`;
  }),

  "tender-complaint": perTender((t) => {
    const count = numberField(t, "complaintCount") ?? 0;
    const upheld = numberField(t, "upheldCount") ?? 0;
    return count === 0
      ? "гомдол бүртгэгдээгүй"
      : `гомдол ${count}${upheld > 0 ? `, үүнээс үндэслэлтэй гэж шийдвэрлэсэн ${upheld}` : ""}`;
  }),

  "late-document-amendment": perTender((t) => {
    const days = numberField(t, "workingDays");
    return days === null
      ? "хугацааг тооцоогүй"
      : `баримт бичгийг өөрчилсөн ${stringField(t, "documentsAmendedAt")} → нээсэн ${stringField(t, "openedAt")}: ажлын ${days} өдөр, хугацааг сунгаагүй`;
  }),

  "deadline-extended-repeatedly": perTender(
    (t) => `хүлээн авах хугацааг сунгасан: ${numberField(t, "deadlineExtensionCount")} удаа`,
  ),

  "evaluation-unextended-over-limit": perTender((t) => {
    const days = numberField(t, "workingDays");
    if (days === null) return "хугацаа тодорхойгүй";
    const extended = isObject(t) && t.evaluationExtended === true ? ", сунгасан" : isObject(t) && t.evaluationExtended === false ? ", сунгаагүй" : "";
    return `нээсэн ${stringField(t, "openedAt")} → шалгаруулсан ${stringField(t, "awardedAt")}: ажлын ${days} өдөр (сунгалтгүй үеийн хязгаар ${numberField(t, "limit")})${extended}`;
  }),

  "award-notice-not-found": perTender((t) => {
    const published = stringField(t, "noticePublishedAt");
    if (published !== null) return `мэдэгдэл нийтлэгдсэн: ${published}`;
    const search = stringField(t, "awardNoticeSearchStatus");
    if (search === "FOUND") return "мэдэгдэл олдсон";
    const awarded = stringField(t, "awardedAt");
    const due = isObject(t) && t.notDueYet === true ? ", нийтлэх хугацаа хараахан дуусаагүй" : "";
    return `мэдэгдлийг хайсан, олдоогүй${awarded === null ? "" : ` (шалгаруулсан ${awarded})`}${due}`;
  }),

  "retender-after-valid-bids": perTender((t) => {
    const valid = numberField(t, "originalValidBidCount");
    const original = stringField(t, "retenderOf");
    if (valid === null || valid === 0) return `анхны тендер ${original}: шаардлага хангасан санал бүртгэгдээгүй`;
    const winner = stringField(t, "winnerName");
    const before = isObject(t) ? t.winnerBidBefore : null;
    const tail =
      winner === null
        ? "дахин зарласан тендерийн шалгарсан санал тэмдэглэгдээгүй"
        : before === true
          ? `шалгарсан ${winner} анхны тендерт шаардлага хангаж байсан`
          : `шалгарсан ${winner} анхны тендерийн шаардлага хангасан оролцогчдын дунд алга`;
    return `анхны тендер ${original}: шаардлага хангасан ${valid} санал ирсэн ч дахин зарласан; ${tail}`;
  }),

  "young-supplier": perContract((c) => {
    const years = numberField(c, "fullYears");
    if (years === null) return "хугацааг тооцоогүй";
    return `үүсгэн байгуулагдсан ${stringField(c, "supplierFoundedAt")} → гэрээ ${stringField(c, "signedAt")}: бүтэн ${years} жил`;
  }),

  "contract-supplier-changed": perContract((c) =>
    isObject(c) && c.supplierChanged === true
      ? "гэрээ байгуулснаас хойш гүйцэтгэгч өөрчлөгдсөн гэж бүртгэгдсэн"
      : "гүйцэтгэгч өөрчлөгдөөгүй гэж бүртгэгдсэн",
  ),

  "contract-extended-repeatedly": perContract((c) => {
    const extended = stringField(c, "extendedEndDate");
    const dates = extended === null ? "" : ` (анхны дуусах огноо ${stringField(c, "endDate")}, сунгасан ${extended})`;
    return `гэрээний хугацааг сунгасан: ${numberField(c, "extensionCount")} удаа${dates}`;
  }),

  "late-opening": perTender((t) => {
    const deadline = stringField(t, "bidDeadlineAt");
    const time = stringField(t, "openedTime");
    const opened = `${stringField(t, "openedAt")}${time === null ? "" : ` ${time}`}`;
    const minutes = numberField(t, "minutesAfterDeadline");
    const gap = minutes === null ? "өөр өдөр нээсэн" : `${minutes} минутын дараа`;
    return `эцсийн хугацаа ${deadline} → нээсэн ${opened}: ${gap} (хязгаар ${numberField(t, "limit")} минут)`;
  }),

  "cancellation-reason-not-found": perTender((t) => {
    if (stringField(t, "tenderStatus") !== "CANCELLED") return "тендер шалгаруулалгүй дууссан гэж бүртгэгдээгүй";
    return stringField(t, "cancellationReasonSearchStatus") === "FOUND"
      ? "шалгаруулалгүй дууссан, шалтгааныг нийтэлсэн баримт олдсон"
      : "шалгаруулалгүй дууссан, шалтгааныг нийтэлсэн баримтыг хайсан, олдоогүй";
  }),

  "funding-above-contract"(inputs) {
    const years = arrayField(inputs, "years").map(
      (y) => `${numberField(y, "year")}: ${stringField(y, "paidAmountMnt") ? formatMntText(stringField(y, "paidAmountMnt")!) : "мэдээлэл алга"}`,
    );
    return [
      `Гэрээний нийт дүн: ${formatMntText(stringField(inputs, "contractTotalMnt") ?? "0")}`,
      `Олгогдсон нийт: ${formatMntText(stringField(inputs, "paidTotalMnt") ?? "0")}`,
      `Жил бүрийн сүүлийн тайлангаар — ${years.join("; ")}`,
    ];
  },

  "award-without-contract"(inputs) {
    const tenders = arrayField(inputs, "tenders");
    const lines = tenders.map((t) => {
      const prefix = tenders.length > 1 ? `${stringField(t, "tenderId")}: ` : "";
      const days = numberField(t, "daysSinceAward");
      return days === null
        ? prefix + notComputableLine(t)
        : `${prefix}Шалгаруулсан ${stringField(t, "awardedAt")}, түүнээс хойш ${days} хоног, гэрээг хайсан, олдоогүй`;
    });
    return lines.length > 0 ? lines : [`Бүртгэгдсэн гэрээ: ${numberField(inputs, "contractCount")}`];
  },

  "handover-not-found": perContract((c) => {
    const handedOver = stringField(c, "handedOverAt");
    if (handedOver !== null) return `хүлээлгэн өгсөн огноо: ${handedOver}`;
    const days = numberField(c, "daysPastEnd");
    if (days === null) return "дуусах огноо байхгүй";
    if (days < 0) return `дуусах огноо ${stringField(c, "effectiveEndDate")}, хугацаа дуусаагүй`;
    const search = stringField(c, "handoverSearchStatus") === "SEARCHED_NOT_FOUND" ? "хүлээлцсэн актыг хайсан, олдоогүй" : "хүлээлцсэн актыг хайгаагүй";
    return `дуусах огноо ${stringField(c, "effectiveEndDate")}, түүнээс хойш ${days} хоног, ${search}`;
  }),

  "budget-without-tender"(inputs) {
    const months = numberField(inputs, "monthsSinceDecision");
    return [
      `Төсвийн мөр: ${numberField(inputs, "budgetLineCount")}, хамгийн эрт шийдвэр: ${stringField(inputs, "earliestDecidedAt")}`,
      months === null ? "Тендер бүртгэгдээгүй" : `Шийдвэрээс хойш ойролцоогоор ${months} сар, тендер бүртгэгдээгүй`,
      inputs !== null && isObject(inputs) && inputs.hasContractOrFunding === true
        ? "Гэрээ эсвэл санхүүжилт бүртгэгдсэн"
        : "Гэрээ, санхүүжилт бүртгэгдээгүй",
    ];
  },
};

/**
 * The lines of a rule that reports one item per tender or per contract: the
 * item's own facts, prefixed with what it is when there is more than one,
 * and the reason in place of the facts where the item could not be computed.
 * A FIRED signal lists only the items that fired, so the card shows what
 * fired it and not every tender of the project.
 */
function perItem(key: "tenders" | "contracts", label: (item: Json) => string, describe: (item: Json) => string) {
  return (inputs: Json, status: SignalStatus): string[] => {
    const items = arrayField(inputs, key);
    const shown = status === "FIRED" ? items.filter((i) => stringField(i, "status") === "FIRED") : items;
    return shown.map((item) => {
      const prefix = items.length > 1 ? `${label(item)}: ` : "";
      if (stringField(item, "status") === "NOT_COMPUTABLE") return prefix + notComputableLine(item);
      return prefix + describe(item);
    });
  };
}

/** A stored status code in words; a code is never shown on a page. */
const BID_LIST_TEXT: Record<string, string> = {
  COMPLETE: "саналын жагсаалт бүрэн",
  PARTIAL: "саналын жагсаалт дутуу",
  UNKNOWN: "саналын жагсаалт бүрэн эсэх тодорхойгүй",
};

const SEARCH_TEXT: Record<string, string> = {
  FOUND: "олдсон",
  SEARCHED_NOT_FOUND: "хайсан, олдоогүй",
  NOT_SEARCHED: "хараахан хайгаагүй",
};

function searchText(status: string | null): string {
  return (status && SEARCH_TEXT[status]) || "тодорхойгүй";
}

function perTender(describe: (item: Json) => string) {
  return perItem("tenders", (t) => stringField(t, "tenderId") ?? "тендер", describe);
}

function perContract(describe: (item: Json) => string) {
  return perItem("contracts", (c) => stringField(c, "supplierName") ?? "гэрээ", describe);
}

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
