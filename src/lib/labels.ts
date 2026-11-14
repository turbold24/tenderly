/** Mongolian labels for stored enum values. */
import type {
  AmountScope,
  BidListStatus,
  BudgetLevel,
  BudgetLineKind,
  EvaluationStatus,
  MatchMethod,
  SearchStatus,
  SignalCategory,
  SignalStatus,
  TenderStatus,
  VerificationStatus,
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

export const SEARCH_STATUS: Record<SearchStatus, string> = {
  NOT_SEARCHED: "Хайлт хийгдээгүй",
  SEARCHED_NOT_FOUND: "Хайсан, олдоогүй",
  FOUND: "Олдсон",
};

export const VERIFICATION: Record<VerificationStatus, string> = {
  VERIFIED: "Баталгаажсан",
  UNVERIFIED: "Баталгаажаагүй",
  REJECTED: "Хасагдсан",
};

export const SIGNAL_CATEGORY: Record<SignalCategory, string> = {
  DATA_GAP: "Мэдээлэл дутуу",
  ATTENTION: "Анхаарал шаардсан",
};

export const SIGNAL_STATUS: Record<SignalStatus, string> = {
  FIRED: "Илэрсэн",
  NOT_FIRED: "Илрээгүй",
  NOT_COMPUTABLE: "Тооцох боломжгүй",
};

export const DISCLAIMER = "Энэ нь зөрчлийн нотолгоо биш, шалгах шаардлагатай үзүүлэлт.";
export const UNVERIFIED_BASIS = "баталгаажаагүй өгөгдөл дээр суурилсан";
export const UNKNOWN_ADMIN_UNIT = "Тодорхойгүй";
