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
  ChangeKind,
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
  AIMAG: "Аймгийн төсөв",
  SOUM: "Сумын төсөв",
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





/** Under a network graph: where the nodes without a name or a page come from. */
export const NETWORK_ORGANIZER_NOTE =
  "«РД …» гэж нэрлэсэн компани болон хуудасгүй тендер нь tender.gov.mn-ийн урилгын нэгдсэн жагсаалтаас (хакатоны зохион байгуулагчийн өгсөн файл) орсон. Тэнд оролцогчийн нэр байхгүй, зөвхөн регистрийн дугаар бий. Tenderly эдгээрийг эх баримтаар нь шалгаагүй бөгөөд дохио, нийт дүн, жагсаалтад оруулаагүй.";

/** What kind of document a source is, as the evidence graph names it. */
export const DOC_TYPE_LABELS = {
  BUDGET_RESOLUTION: "Төсвийн тогтоол",
  TENDER_NOTICE: "Тендерийн урилга",
  TENDER_RESULT: "Тендерийн үр дүн",
  CONTRACT: "Гэрээ",
  PROGRESS_REPORT: "Явцын тайлан",
  OTHER: "Бусад баримт",
} as const;

export const DISCLAIMER = "Энэ нь зөрчлийн нотолгоо биш, шалгах шаардлагатай үзүүлэлт.";
export const UNVERIFIED_BASIS = "Эх баримттай тулгаж шалгаагүй өгөгдөлд тулгуурласан";

export const TAGLINE = "Төсвөөс санхүүжилт хүртэлх мөнгөний мөр";
/** The footer's notice line. */
export const NOTICE = ["Туршилтын хувилбар.", "Өгөгдөл баталгаажаагүй."] as const;

/** The demo site's line above every page (components/demo-notice.tsx). */
export const DEMO_NOTICE = {
  title: "Үзүүлэнгийн сайт.",
  /** `real`: the units whose data is real, each with its kind ("Баянзүрх дүүрэг"). */
  partly: (real: string) => `Бодит өгөгдөл: ${real}. Бусад дүүрэг, аймгийн өгөгдөл зохиомол бөгөөд бодит худалдан авалтын бүртгэл биш.`,
  all: "Энд байгаа өгөгдөл зохиомол бөгөөд бодит худалдан авалтын бүртгэл биш.",
} as const;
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
 * A register number that no bid or contract document gives: it was looked up
 * in the state registry by the company's name, so it is a match, not a
 * statement of the source. Still to be reviewed by the team.
 */
export const REGISTER_BY_NAME =
  "Энэ регистрийн дугаар тендер, гэрээний баримтад байхгүй. Улсын бүртгэлийн мэдээллээс компанийн нэрээр нь тулгаж авсан; яг энэ компани мөн эсэх нь баталгаажаагүй.";
export const REGISTER_BY_NAME_SHORT = "нэрээр тулгасан";
/** The same, as a line of the repeat-winner signal. */
export const REGISTER_BY_NAME_SIGNAL =
  "Гэрээнүүдийг регистрийн дугаараар нэгтгэсэн. Дугаарыг улсын бүртгэлийн мэдээллээс компанийн нэрээр нь тулгаж авсан.";

/** The same, as a line of the blacklist signal, where the match matters most. */
export const REGISTER_BY_NAME_BLACKLIST =
  "Анхаар: гүйцэтгэгчийн регистрийн дугаарыг гэрээнд бичээгүй, улсын бүртгэлээс компанийн нэрээр тулгасан. Хар жагсаалттай тулгалт энэ дугаарт тулгуурласан.";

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

/** The project page's complaints section (components/project-complaints.tsx). */
export const COMPLAINTS = {
  title: "Иргэний санал, гомдол",
  officialTitle: "Тендерийн талаар албан ёсоор гаргасан гомдол",
  intro:
    "Энэ төслийн тендерийн талаар албан ёсоор гаргасан гомдлын бүртгэл. Гомдол гаргагчийн нэрийг бүртгэдэггүй; гомдол гарсан нь зөрчил байсан гэсэн нотолгоо биш.",
  noTender: "Энэ төсөлд тендер бүртгэгдээгүй тул гомдлын бүртгэлийг шалгах тендер алга.",
  notSearched: "Энэ тендерийн гомдлын бүртгэлийг хараахан шалгаагүй. Гомдол байхгүй гэсэн үг биш.",
  noneFound: "Гомдлын бүртгэлийг шалгасан, энэ тендерт гомдол олдоогүй.",
  open: "шийдвэрлэгдээгүй",
  outcome: {
    UPHELD: "үндэслэлтэй гэж үзсэн",
    DISMISSED: "үндэслэлгүй гэж үзсэн",
    WITHDRAWN: "гомдлоо татсан",
    UNKNOWN: "шийдвэр нь бүртгэлд тодорхойгүй",
  },
} as const;

/** What readers send about a project (components/report-form.tsx, lib/reports). */
export const REPORTS = {
  title: "Танд хэлэх зүйл байна уу?",
  intro:
    "Энэ төслийн талаар анзаарсан зүйлээ багт илгээнэ үү. Нэр, холбоо барих мэдээлэл асуухгүй. Таны бичсэн зүйл сайтад нийтлэгдэхгүй; баг шалгасны дараа зөвхөн асуудлын төрөл, тоо нь харагдана.",
  open: "Гомдол, мэдээлэл илгээх",
  issueLegend: "Ямар асуудал вэ?",
  suggestedHint: "Энэ төслийн одоогийн байдалд тохирох сонголтыг эхэнд тавьсан.",
  textLabel: "Дэлгэрэнгүй (заавал биш)",
  textLabelOther: "Юу болсныг бичнэ үү",
  textHint: "Хэзээ, хаана, юу харснаа бичвэл шалгахад тустай. Хүний нэр, утас, гэрийн хаяг бүү бичээрэй.",
  send: "Илгээх",
  sending: "Илгээж байна…",
  cancel: "Болих",
  sentTitle: "Баярлалаа, хүлээн авлаа.",
  sentText: "Баг шалгасны дараа энэ асуудлын тоонд нэмэгдэнэ. Таны бичсэн зүйл нийтлэгдэхгүй.",
  again: "Өөр асуудал илгээх",
  errors: {
    issue: "Асуудлын төрлөө сонгоно уу.",
    "text-required": "«Бусад» сонгосон бол юу болсныг товч бичнэ үү.",
    "text-long": "Бичвэр хэт урт байна. Товчилно уу.",
    invalid: "Хуудсыг дахин ачаалаад илгээнэ үү.",
    limit: "Өнөөдөр илгээх хязгаарт хүрлээ. Маргааш дахин илгээнэ үү.",
    failed: "Илгээж чадсангүй. Түр хүлээгээд дахин оролдоно уу.",
  },
  countsTitle: "Иргэдийн мэдээлсэн асуудал",
  countsNote: "Багийн хянасан мэдээллийн тоо. Иргэний мэдээлэл нь зөрчил байсан гэсэн нотолгоо биш.",
  /** The page of every project's reviewed reports (components/pages/reports-page.tsx). */
  page: {
    title: "Иргэдийн мэдээлэл",
    intro: "Иргэд төслийн хуудаснаас илгээсэн мэдээллийг төсөл тус бүрээр, хамгийн олон мэдээлэл ирснээс нь эхлэн жагсаав.",
    caution:
      "Зөвхөн багийн хянасан мэдээллийн төрөл, тоог харуулна; бичвэр нийтлэгдэхгүй. Иргэний мэдээлэл нь зөрчил байсан гэсэн нотолгоо биш.",
    how: "Мэдээлэл илгээх бол тухайн төслийн хуудасны «Иргэний санал, гомдол» хэсгийг нээнэ үү.",
    tiles: { projects: "Мэдээлэл ирсэн төсөл", reports: "Хянасан мэдээлэл", topIssue: "Хамгийн олон дурдсан асуудал" },
    total: "мэдээлэл",
    empty: "Одоогоор багийн хянасан мэдээлэл алга. Төслийн хуудаснаас мэдээлэл илгээж болно.",
    allProjects: "Бүх төслийг үзэх",
  },
} as const;

/**
 * The gap queue (components/pages/gaps-page.tsx) and the "send a document"
 * link. A gap is data the site does not have, never a finding: the wording
 * says "not recorded" or "not searched", never that something was not done.
 * Still to be reviewed by the team, like the rest of this file.
 */
export const GAPS = {
  title: "Дутуу баримт",
  intro: "Төсөл бүрийн мөнгөний мөрөөс ямар баримт, мэдээлэл дутуу байгааг төсөвт өртөг ихтэйгээс нь эхлэн жагсаав.",
  caution:
    "«Дутуу» гэдэг нь энд бүртгэгдээгүй, эсвэл хараахан хайгаагүй гэсэн үг. Баримт байхгүй, эсвэл ямар нэг зүйл болоогүй гэсэн нотолгоо биш. «Татгалзсан» мөрийг тоолоогүй.",
  /** Shown only when the form is configured. */
  submitIntro:
    "Танд холбогдох баримтын нээлттэй холбоос байвал «Баримт илгээх»-ийг дарж маягтаар илгээнэ үү. Илгээсэн баримтыг баг шалгаж, эх сурвалжтай нь бүртгэсний дараа л сайтад гарна.",
  submit: "Баримт илгээх",
  /** The filter's options and the lines of a project's row. */
  types: {
    tender: "Тендер бүртгэгдээгүй",
    contract: "Гэрээ бүртгэгдээгүй",
    funding: "Санхүүжилтийн гүйцэтгэлийн тайлан бүртгэгдээгүй",
    bidList: "Саналын жагсаалт бүрэн гэж тэмдэглэгдээгүй",
    handover: "Хүлээлцсэн огноо бүртгэгдээгүй",
    unverified: "Баталгаажаагүй мөртэй",
  },
  /** What the form is prefilled with: the document that would close the gap. */
  items: {
    tender: "Тендерийн урилга эсвэл үр дүн",
    contract: "Гэрээ",
    funding: "Санхүүжилтийн гүйцэтгэлийн тайлан",
    bidList: "Тендерт ирсэн бүх саналын жагсаалт",
    handover: "Хүлээлцсэн акт",
  },
  tiles: {
    projects: "Дутуу мэдээлэлтэй төсөл",
    contract: "Гэрээ бүртгэгдээгүй төсөл",
    bidList: "Саналын жагсаалт бүрэн гэж тэмдэглэгдээгүй тендер",
    handover: "Хүлээлцсэн огноо бүртгэгдээгүй гэрээ",
  },
  unverified: {
    lead: "Баталгаажаагүй мөр",
    budgetLines: "төсөв",
    tenders: "тендер",
    contracts: "гэрээ",
    reports: "тайлан",
  },
  filterLabel: "Дутуу зүйлийн төрөл",
  all: "Бүгд",
  none: "Энэ шүүлтэд тохирох төсөл алга.",
  empty: "Дутуу мэдээлэлтэй төсөл алга.",
} as const;

/** The "what's new" page: what each import changed (lib/import/changes.ts). */
export const WHATS_NEW = {
  title: "Шинэчлэл",
  intro: "Өгөгдлийг шинэчлэх бүрд өмнөх хувилбартай харьцуулахад юу нэмэгдэж, өөрчлөгдсөнийг шинээс нь эхлэн жагсаав.",
  caution:
    "Энд шинээр бүртгэгдсэн мөр, дохионы болон эрсдэлийн түвшний өөрчлөлт л гарна. Түвшнийг зөвхөн ижил дүрэм, жингээр тооцсон хоёр шинэчлэлийн хооронд харьцуулна. Байсан мөрийн засвар болон «Татгалзсан» мөр орохгүй. «Бүртгэгдсэн» гэдэг нь энэ сайтад орсон өдрийг хэлнэ, баримт гарсан өдрийг биш.",
  kinds: {
    PROJECT_ADDED: "Шинэ төсөл нэмэгдсэн",
    PROJECT_REMOVED: "Төсөл жагсаалтаас хасагдсан",
    BUDGET_LINE_ADDED: "Төсвийн мөр нэмэгдсэн",
    TENDER_ADDED: "Тендер бүртгэгдсэн",
    CONTRACT_ADDED: "Гэрээ бүртгэгдсэн",
    CONTRACT_HANDED_OVER: "Хүлээлцсэн огноо бүртгэгдсэн",
    PROGRESS_REPORT_ADDED: "Санхүүжилтийн гүйцэтгэлийн тайлан нэмэгдсэн",
    SIGNAL_FIRED: "Дохио гарсан",
    SIGNAL_CLEARED: "Дохио гарахаа больсон",
    RISK_LEVEL_CHANGED: "Эрсдэлийн түвшин өөрчлөгдсөн",
  },
  /** A project with no level: the index was withheld for low coverage and no critical indicator fired. */
  noLevel: "тооцоогүй",
  count: (n: number) => `${n} өөрчлөлт`,
  /** The newest import, when it changed nothing. */
  unchanged: (date: string) => `Сүүлийн шинэчлэл (${date}): өмнөхөөс өөрчлөгдсөн зүйл алга.`,
  empty: "Одоогоор бүртгэгдсэн өөрчлөлт алга. Өгөгдлийг дараагийн удаа шинэчлэхээс эхлэн энд гарна.",
  dateLink: "Юу шинэчлэгдсэнийг үзэх",
} as const satisfies { kinds: Record<ChangeKind, string>; [key: string]: unknown };
