/**
 * Mongolian labels for stored enum values and fixed interface copy. The eleven
 * state labels (verification, signal status and category, search status) live
 * in lib/states.ts.
 */
import type {
  AmountScope,
  BidListStatus,
  BudgetLevel,
  BudgetLineKind,
  EvaluationStatus,
  MatchMethod,
  TenderStatus,
} from "@/generated/prisma/enums";

export const STEP_LABELS = {
  budget: "Төсөв",
  tender: "Тендер",
  contract: "Гэрээ",
  // Our progress rows are financial execution, never physical progress.
  funding: "Санхүүжилтийн гүйцэтгэл",
} as const;

export const BUDGET_KIND: Record<BudgetLineKind, string> = {
  APPROVED: "Батлагдсан",
  AMENDED: "Тодотгосон",
};

export const AMOUNT_SCOPE: Record<AmountScope, string> = {
  TOTAL_COST: "Нийт төсөвт өртөг",
  YEAR_ALLOCATION: "Тухайн жилийн санхүүжилт",
};

export const BUDGET_LEVEL: Record<BudgetLevel, string> = {
  DISTRICT: "Дүүргийн төсөв",
  CAPITAL: "Нийслэлийн төсөв",
  STATE: "Улсын төсөв",
};

export const TENDER_STATUS: Record<TenderStatus, string> = {
  OPEN: "Зарлагдсан",
  AWARDED: "Гэрээ байгуулах эрх олгосон",
  CANCELLED: "Цуцлагдсан",
  UNKNOWN: "Тодорхойгүй",
};

export const MATCH_METHOD: Record<MatchMethod, string> = {
  CODE: "Кодоор холбосон",
  NAME: "Нэрээр холбосон",
  MANUAL: "Гараар холбосон",
};

export const BID_LIST_STATUS: Record<BidListStatus, string> = {
  COMPLETE: "Саналын жагсаалт бүрэн",
  PARTIAL: "Саналын жагсаалт дутуу",
  UNKNOWN: "Саналын жагсаалт бүрэн эсэх тодорхойгүй",
};

export const EVALUATION_STATUS: Record<EvaluationStatus, string> = {
  VALID: "Шаардлага хангасан",
  ELIMINATED: "Хасагдсан",
  UNKNOWN: "Тодорхойгүй",
};





export const DISCLAIMER = "Энэ нь зөрчлийн нотолгоо биш, шалгах шаардлагатай үзүүлэлт.";
export const UNVERIFIED_BASIS = "Баталгаажаагүй өгөгдөл дээр суурилсан";

export const TAGLINE = "Төсвөөс санхүүжилт хүртэлх мөнгөний мөр";
/** NoticeBar and footer: the first sentence is bold in the NoticeBar. */
export const NOTICE = ["Туршилтын хувилбар.", "Өгөгдөл баталгаажаагүй."] as const;
/** Shown for a fact the data does not have; never zero, never "none". */
export const MISSING = "Мэдээлэл алга";
export const UNKNOWN_AMOUNT = "дүн тодорхойгүй";
export const NEW_TAB = " (шинэ цонхонд нээгдэнэ)";
export const UNKNOWN_ADMIN_UNIT = "Тодорхойгүй";
/** A supplier grouped by the spelling of its name, because no row gives a register number. */
export const NO_REGISTER =
  "Регистрийн дугаар бүртгэгдээгүй. Нэр нь ижил бичигдсэн мөрүүдийг нэгтгэсэн; нэг компани мөн эсэх нь баталгаажаагүй.";
export const NO_REGISTER_SHORT = "Регистргүй, нэрээр нэгтгэсэн";
