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

/**
 * The assistant panel (components/chat). Wording still to be reviewed by the
 * team, like the rest of this file.
 */
export const CHAT = {
  title: "Өгөгдлөөс асуух",
  open: "Өгөгдлөөс асуух",
  close: "Хаах",
  restart: "Шинээр эхлэх",
  /** Under the title in the panel's header. */
  subtitle: "Сайтын өгөгдлөөс хариулна",
  trial: "Туршилт",
  /** The empty panel: a line in small capitals, a heading, then the intro. */
  eyebrow: "Төсвийн мэдээллийн туслах",
  heading: "Юу мэдэхийг хүсэж байна вэ?",
  intro: "Төсөл, тендер, гэрээ, нийлүүлэгчийн талаар энгийн үгээр асуугаарай. Хариултыг хиймэл оюун сайтад бүртгэгдсэн өгөгдлөөс бэлтгэнэ.",
  examplesTitle: "Жишээ асуулт",
  examples: [
    "Хамгийн өндөр төсөвт өртөгтэй 5 төсөл аль вэ?",
    "Гэрээ нь олдоогүй хэдэн төсөл байна вэ?",
    "Хамгийн их дүнтэй гэрээ байгуулсан нийлүүлэгчид хэн бэ?",
  ],
  /** On a project page, in place of the first example. */
  projectExample: "Энэ төсөл дээр ямар дохио илэрсэн бэ?",
  inputLabel: "Асуулт",
  placeholder: "Асуултаа бичнэ үү",
  send: "Илгээх",
  /** Beside the key name "Enter" under the input. */
  enterHint: "илгээх",
  copy: "Хариулт хуулах",
  copied: "Хуулсан",
  you: "Та",
  assistant: "Туслах",
  working: "Өгөгдлөөс хайж байна",
  sourcesTitle: "Хариултад ашигласан бүртгэл",
  /** Under the input, always visible. */
  caution: "Хиймэл оюуны хариулт алдаатай байж болно. Эх сурвалжаас нь шалгаарай.",
  errors: {
    busy: "Одоогоор ачаалал ихтэй байна. Түр хүлээгээд дахин оролдоно уу.",
    unavailable: "Туслах одоогоор ажиллахгүй байна.",
    declined: "Энэ асуултад хариулах боломжгүй байна.",
    failed: "Хариулт авахад алдаа гарлаа. Дахин оролдоно уу.",
  },
} as const;
