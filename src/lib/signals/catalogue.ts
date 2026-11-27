/**
 * The team's indicator workbook ("Tenderly risk indicators", sheet
 * `indicators for tenderly`), transcribed: all 55 indicators with the code,
 * weight, critical flag, firing conditions and legal basis the workbook
 * gives them.
 *
 * It is the one list the risk index counts against. An indicator is `live`
 * when a rule scores it, `needs-data` when the rule could be written but the
 * data is not there, and `not-planned` where we have decided not to build
 * it. Coverage is measured against every entry here, not only the live ones,
 * so the page can never make the data look more complete than it is.
 *
 * tests/catalogue.test.ts checks this against RULES in both directions.
 */
import type { IndicatorFamily } from "./config";

export type IndicatorState = "live" | "needs-data" | "not-planned";

export type CatalogueEntry = {
  code: string;
  family: IndicatorFamily;
  /** The workbook's sub-group, e.g. "A1. Тендер хүлээн авах хугацаа". */
  group: string;
  title: string;
  kind: "LEGAL" | "RISK";
  weight: 1 | 2 | 3;
  critical: boolean;
  /** The workbook's score-1 condition. */
  high: string;
  /** Its score-0.5 condition, where it gives one. */
  medium: string | null;
  legalBasis: string;
  state: IndicatorState;
  /** The rules that score it; empty unless live. */
  ruleIds: string[];
  /** What it would take, or why it is not planned; null when live. */
  needs: string | null;
};

const NEED_SPEC_TEXT = "Тендерийн баримт бичгийн техникийн тодорхойлолтын текст бидэнд байхгүй.";
const NEED_REGISTRY = "Улсын бүртгэлийн эзэмшигч, захирлын өгөгдөл. Хувь хүний мэдээлэл тул багийн шийдвэр шаардлагатай.";
const NEED_COMPLAINTS = "Гомдлын бүртгэл, шийдвэрийн огноо.";
const NEED_NOTICE = "Шалгаруулалтын мэдэгдлийн огноо хүснэгтэд байхгүй.";
const NEED_EVALUATION = "Тендер шалгаруулсан (үнэлгээ дууссан) огноо хүснэгтэд байхгүй.";
const NEED_THRESHOLDS = "Засгийн газрын тогтоосон аргын босго үнэ, хүчин төгөлдөр болсон огноотой нь.";
const NEED_AMENDMENTS = "Гэрээ, тендерийн хугацааны өөрчлөлтийн түүх. Одоо зөвхөн нэг сунгасан огноо хадгалдаг.";

export const INDICATOR_CATALOGUE: CatalogueEntry[] = [
  // ------------------------------------------------------------- A. Хугацаа
  {
    code: "A1.1", family: "A", group: "A1. Тендер хүлээн авах хугацаа",
    title: "Нээлттэй тендерийн хүлээн авах хугацаа 15 ажлын өдрөөс бага",
    kind: "LEGAL", weight: 2, critical: false,
    high: "Зарласан огнооноос хүлээн авах эцсийн огноо хүртэл < 15 ажлын өдөр",
    medium: null, legalBasis: "ТБОНӨХБАҮХАтХ 32.3",
    state: "live", ruleIds: ["short-bidding-window"], needs: null,
  },
  {
    code: "A1.2", family: "A", group: "A1. Тендер хүлээн авах хугацаа",
    title: "Гадаадын оролцогч оролцох боломжтой өндөр дүнтэй тендерт хүлээн авах хугацаа 20 ажлын өдрөөс бага",
    kind: "LEGAL", weight: 2, critical: false,
    high: "8.3-т заасан босгоос дээш төсөвт өртөгтэй тендерт < 20 ажлын өдөр",
    medium: null, legalBasis: "ТБОНӨХБАҮХАтХ 32.3, 8.3",
    state: "needs-data", ruleIds: [],
    needs: "8.3-д заасан босго үнэ. Ангиллын багана нэмэгдсэн ч босго үнэгүйгээр тооцох боломжгүй.",
  },
  {
    code: "A1.3", family: "A", group: "A1. Тендер хүлээн авах хугацаа",
    title: "Тендер хүлээн авах хугацаа хэт урт (ижил төрлийн тендерийн медианаас хамаагүй урт)",
    kind: "RISK", weight: 1, critical: false,
    high: "Медианаас ≥ 2 дахин урт", medium: "Медианаас 1.5-2 дахин урт",
    legalBasis: "IMF WP/22/94",
    state: "live", ruleIds: ["long-bidding-window"], needs: null,
  },
  {
    code: "A2.1", family: "A", group: "A2. Тодруулга, өөрчлөлт",
    title: "Тендерийн баримт бичгийн өөрчлөлт цахим системд нийтлэгдээгүй",
    kind: "LEGAL", weight: 2, critical: false,
    high: "Өөрчлөлт хийгдсэн ч tender.gov.mn-д нийтлэгдээгүй", medium: null,
    legalBasis: "ТБОНӨХБАҮХАтХ 11.12",
    state: "needs-data", ruleIds: [], needs: "Тендерийн баримт бичгийн хувилбарууд, өөрчлөлтийн мэдэгдэл.",
  },
  {
    code: "A2.2", family: "A", group: "A2. Тодруулга, өөрчлөлт",
    title: "Эцсийн хугацаанаас өмнөх сүүлийн өдрүүдэд баримт бичгийг өөрчилсөн ч хугацааг сунгаагүй",
    kind: "RISK", weight: 1, critical: false,
    high: "Эцсийн хугацаанаас ≤ 3 ажлын өдрийн өмнө өөрчилсөн, сунгаагүй",
    medium: "4-5 ажлын өдрийн өмнө өөрчилсөн, сунгаагүй",
    legalBasis: "ТБОНӨХБАҮХАтХ 11.12, 19.2",
    state: "needs-data", ruleIds: [], needs: NEED_AMENDMENTS,
  },
  {
    code: "A2.3", family: "A", group: "A2. Тодруулга, өөрчлөлт",
    title: "Тендерийн баримт бичигт тодруулга, өөрчлөх хүсэлтийн тоо хэт олон",
    kind: "RISK", weight: 1, critical: false,
    high: "Ижил төрлийн тендерүүдийн 90-р хувиас (P90) дээш", medium: "75-90-р хувийн хооронд",
    legalBasis: "ТБОНӨХБАҮХАтХ 19.1",
    state: "needs-data", ruleIds: [], needs: "Тодруулгын хүсэлтийн тоо.",
  },
  {
    code: "A2.4", family: "A", group: "A2. Тодруулга, өөрчлөлт",
    title: "Тендер хүлээн авах хугацааг олон удаа сунгасан",
    kind: "RISK", weight: 1, critical: false,
    high: "≥ 3 удаа сунгасан", medium: "2 удаа сунгасан",
    legalBasis: "ТБОНӨХБАҮХАтХ 11.12",
    state: "needs-data", ruleIds: [], needs: NEED_AMENDMENTS,
  },
  {
    code: "A3.1", family: "A", group: "A3. Нээлт, үнэлгээ",
    title: "Тендерийг хүлээн авах хугацаа дууссанаас хойш 1 цагаас хожуу нээсэн",
    kind: "LEGAL", weight: 1, critical: false,
    high: "Нээсэн цаг − эцсийн хугацаа > 1 цаг", medium: null,
    legalBasis: "ТБОНӨХБАҮХАтХ 23.1",
    state: "needs-data", ruleIds: [], needs: "Огноонууд цагийн нарийвчлалтай. Одоо зөвхөн өдрөөр хадгалдаг.",
  },
  {
    code: "A3.2", family: "A", group: "A3. Нээлт, үнэлгээ",
    title: "Үнэлгээ нээснээс хойш 15 ажлын өдрөөс урт үргэлжилсэн (сунгалтгүй)",
    kind: "LEGAL", weight: 1, critical: false,
    high: "Сунгалтгүйгээр > 15 ажлын өдөр", medium: null,
    legalBasis: "ТБОНӨХБАҮХАтХ 24.1",
    state: "needs-data", ruleIds: [], needs: "Үнэлгээний хугацааг сунгасан бүртгэл. Сунгалтгүй гэдгийг мэдэхгүйгээр 24.1-ийн богино хязгаарыг хэрэглэх боломжгүй; сунгалттай ч хамаарах 24.3-ын хязгаарыг A3.3 шалгана.",
  },
  {
    code: "A3.3", family: "A", group: "A3. Нээлт, үнэлгээ",
    title: "Сунгалттай ч үнэлгээ нийт 30 ажлын өдрөөс урт",
    kind: "LEGAL", weight: 2, critical: false,
    high: "Сунгалттай > 30 ажлын өдөр", medium: null,
    legalBasis: "ТБОНӨХБАҮХАтХ 24.3",
    state: "live", ruleIds: ["long-evaluation"], needs: null,
  },
  {
    code: "A3.4", family: "A", group: "A3. Нээлт, үнэлгээ",
    title: "Үнэлгээ хэт богино хугацаанд хийгдсэн (нээснээс шалгаруулах хүртэл)",
    kind: "RISK", weight: 1, critical: false,
    high: "≥ 3 оролцогчтой тендерийг ≤ 1 ажлын өдөрт шалгаруулсан", medium: "2 ажлын өдөрт шалгаруулсан",
    legalBasis: "IMF WP/22/94",
    state: "live", ruleIds: ["short-evaluation"], needs: null,
  },
  {
    code: "A4.1", family: "A", group: "A4. Гэрээ байгуулах",
    title: "Шалгарсан тухай мэдэгдлээс хойш 6 ажлын өдөр хүрэхээс өмнө гэрээ байгуулсан",
    kind: "LEGAL", weight: 2, critical: false,
    high: "< 6 ажлын өдөр (нэг оролцогч, шууд гэрээ, хүрээний гэрээнээс бусад)", medium: null,
    legalBasis: "ТБОНӨХБАҮХАтХ 30.1, 30.2",
    state: "live", ruleIds: ["contract-soon-after-notice"], needs: null,
  },
  {
    code: "A4.2", family: "A", group: "A4. Гэрээ байгуулах",
    title: "Гомдол шийдвэрлэгдээгүй байхад гэрээ байгуулсан",
    kind: "LEGAL", weight: 3, critical: true,
    high: "Гомдол хүлээн авсан огноо < гэрээний огноо < гомдол шийдвэрлэсэн огноо", medium: null,
    legalBasis: "ТБОНӨХБАҮХАтХ 30.3.2, 59.6-59.7",
    state: "needs-data", ruleIds: [], needs: NEED_COMPLAINTS,
  },
  {
    code: "A4.3", family: "A", group: "A4. Гэрээ байгуулах",
    title: "Огнооны логик зөрчил: гэрээ мэдэгдлээс өмнө, эсвэл санхүүжилт гэрээнээс өмнө",
    kind: "LEGAL", weight: 2, critical: false,
    high: "Гэрээ < мэдэгдэл, эсвэл санхүүжилт < гэрээ", medium: null,
    legalBasis: "Өгөгдлийн логик",
    state: "live", ruleIds: ["contract-before-tender-opening", "funding-before-contract"],
    needs: null,
  },
  {
    code: "A5.1", family: "A", group: "A5. Төлөвлөлт, улирал",
    title: "Жилийн эцэст (11-12 сард) тендер, шууд гэрээ бөөгнөрсөн",
    kind: "RISK", weight: 1, critical: false,
    high: "12-р сард зарласан", medium: "11-р сард зарласан",
    legalBasis: "ТБОНӨХБАҮХАтХ 35.1.1",
    state: "live", ruleIds: ["year-end-tender"], needs: null,
  },

  // --------------------------------------------------- B. Худалдан авах арга
  {
    code: "B1.1", family: "B", group: "B1. Арга сонголт",
    title: "Тендер хуваах: нэг захиалагч, ижил төрлийн ажил, богино хугацаанд, тус бүр босгоос доош боловч нийлбэр нь босгоос дээш",
    kind: "LEGAL", weight: 3, critical: false,
    high: "90 хоногт ≥ 2 худалдан авалт, тус бүр босгоос доош, нийлбэр нь босгоос дээш",
    medium: "Ижил нөхцөл 180 хоногт",
    legalBasis: "ТБОНӨХБАҮХАтХ 10.3",
    state: "needs-data", ruleIds: [], needs: NEED_THRESHOLDS,
  },
  {
    code: "B1.2", family: "B", group: "B1. Арга сонголт",
    title: "Төсөвт өртөг аргын босгоос яг доогуур (босгын 90-100%)",
    kind: "RISK", weight: 2, critical: false,
    high: "Босгын 95-100%", medium: "Босгын 90-95%",
    legalBasis: "ТБОНӨХБАҮХАтХ 10.2, 10.12",
    state: "needs-data", ruleIds: [], needs: NEED_THRESHOLDS,
  },
  {
    code: "B1.3", family: "B", group: "B1. Арга сонголт",
    title: "Хаалттай (нээлттэй бус) аргаар шалгаруулсан: шууд гэрээ, хязгаарлагдмал тендер, харьцуулалт",
    kind: "RISK", weight: 3, critical: false,
    high: "Шууд гэрээ эсвэл хязгаарлагдмал тендер", medium: "Харьцуулалтын арга",
    legalBasis: "ТБОНӨХБАҮХАтХ 32.1, 35.1; IMF WP/22/94",
    state: "live", ruleIds: ["non-open-method"], needs: null,
  },

  // ---------------------------------------------------------- C. Өрсөлдөөн
  {
    code: "C1.1", family: "C", group: "C1. Оролцоо, үнэлгээ",
    title: "Нэг оролцогчтой тендер",
    kind: "RISK", weight: 3, critical: false,
    high: "1 оролцогч", medium: "2 оролцогч",
    legalBasis: "ТБОНӨХБАҮХАтХ 30.2.1; IMF WP/22/94",
    state: "live", ruleIds: ["single-bidder"], needs: null,
  },
  {
    code: "C1.2", family: "C", group: "C1. Оролцоо, үнэлгээ",
    title: "Бүх тендерээс шалтгаан заалгүй татгалзсан",
    kind: "LEGAL", weight: 2, critical: false,
    high: "Бүгдээс татгалзсан, шалтгаан нийтлэгдээгүй", medium: null,
    legalBasis: "ТБОНӨХБАҮХАтХ 28.4",
    state: "needs-data", ruleIds: [],
    needs: "Шалгаруулалтын шийдвэр ба татгалзсан шалтгаан. Тендерийн төлөв дангаараа шалтгааныг хэлэхгүй.",
  },
  {
    code: "C1.3", family: "C", group: "C1. Оролцоо, үнэлгээ",
    title: "Хамгийн бага үнийн санал хасагдаж, илүү үнэтэй нь шалгарсан",
    kind: "RISK", weight: 2, critical: false,
    high: "Хамгийн бага санал хасагдаж, ≥ 5% илүү үнэтэй нь шалгарсан",
    medium: "< 5% илүү үнэтэй нь шалгарсан",
    legalBasis: "Тендер үнэлэх аргачлал (Сангийн сайдын А/255)",
    state: "live", ruleIds: ["winner-not-lowest-bid"], needs: null,
  },
  {
    code: "C1.4", family: "C", group: "C1. Оролцоо, үнэлгээ",
    title: "Оролцогчдын ихэнх нь шаардлага хангаагүй гэж хасагдсан",
    kind: "RISK", weight: 2, critical: false,
    high: "≥ 3 оролцогчоос ≥ 75% хасагдсан", medium: "50-75% хасагдсан",
    legalBasis: "Тендер үнэлэх аргачлал (А/255)",
    state: "live", ruleIds: ["most-bidders-eliminated"], needs: null,
  },
  {
    code: "C1.5", family: "C", group: "C1. Оролцоо, үнэлгээ",
    title: "Шаардлага хангасан тендер ирсэн ч цуцалж, дахин зарласан",
    kind: "RISK", weight: 2, critical: false,
    high: "Дахин зарлаж, анхны шаардлага хангасан оролцогчоос өөр компани шалгарсан",
    medium: "Дахин зарласан",
    legalBasis: "ТБОНӨХБАҮХАтХ 28.4",
    state: "needs-data", ruleIds: [],
    needs: "Цуцалсан тендерийг дахин зарласантай нь холбох талбар.",
  },
  {
    code: "C2.1", family: "C", group: "C2. Техникийн шаардлага",
    title: "Техникийн тодорхойлолтод брэнд, патент, үйлдвэрлэгч, нийлүүлэгчийн нэр заасан",
    kind: "LEGAL", weight: 3, critical: false,
    high: "Тодорхойлолтын текстэд брэнд/үйлдвэрлэгчийн нэр илэрсэн", medium: null,
    legalBasis: "ТБОНӨХБАҮХАтХ 12.4",
    state: "not-planned", ruleIds: [], needs: NEED_SPEC_TEXT,
  },
  {
    code: "C2.2", family: "C", group: "C2. Техникийн шаардлага",
    title: "«Эсвэл түүнтэй адилтгах» хэллэгийг бичгээр үндэслэлгүйгээр ашигласан",
    kind: "LEGAL", weight: 1, critical: false,
    high: "Адилтгах хэллэг байгаа ч бичгэн үндэслэл хавсаргаагүй", medium: null,
    legalBasis: "ТБОНӨХБАҮХАтХ 12.5",
    state: "not-planned", ruleIds: [], needs: NEED_SPEC_TEXT,
  },
  {
    code: "C2.3", family: "C", group: "C2. Техникийн шаардлага",
    title: "Гүйцэтгэлтэй холбоогүй, нэг компанид тааруулсан шаардлага тавьсан",
    kind: "RISK", weight: 2, critical: false,
    high: "Тусгай шаардлагатай (гэрчилгээ, тоног төхөөрөмж, байршил г.м.) бөгөөд 1 оролцогчтой",
    medium: "Тусгай шаардлагатай, 2 оролцогчтой",
    legalBasis: "ТБОНӨХБАҮХАтХ 15.4",
    state: "not-planned", ruleIds: [], needs: NEED_SPEC_TEXT,
  },

  // --------------------------------------------------- D. Оролцогч компани
  {
    code: "D1.1", family: "D", group: "D1. Оролцох эрхгүй этгээд",
    title: "Шалгарсан компани хар жагсаалтад байгаа (3 жил)",
    kind: "LEGAL", weight: 3, critical: true,
    high: "Гэрээний огноонд хар жагсаалтад байсан", medium: null,
    legalBasis: "ТБОНӨХБАҮХАтХ 7.1.8, 56.8",
    state: "needs-data", ruleIds: [], needs: "Худалдан авах ажиллагааны хар жагсаалт, огноотой нь.",
  },
  {
    code: "D1.2", family: "D", group: "D1. Оролцох эрхгүй этгээд",
    title: "Татвар, нийгмийн даатгалын өртэй, эсвэл төлбөрийн чадваргүй",
    kind: "LEGAL", weight: 2, critical: false,
    high: "Тендер ирүүлэх үед өртэй / төлбөрийн чадваргүй", medium: null,
    legalBasis: "ТБОНӨХБАҮХАтХ 7.1",
    state: "needs-data", ruleIds: [], needs: "Татвар, НДШ-ийн өрийн мэдээлэл.",
  },
  {
    code: "D1.3", family: "D", group: "D1. Оролцох эрхгүй этгээд",
    title: "Авлига, мөнгө угаах гэмт хэрэгт ял шийтгүүлсэн",
    kind: "LEGAL", weight: 3, critical: true,
    high: "Компани эсвэл удирдлага ял шийтгүүлсэн", medium: null,
    legalBasis: "ТБОНӨХБАҮХАтХ 7.1.6",
    state: "needs-data", ruleIds: [], needs: NEED_REGISTRY,
  },
  {
    code: "D2.1", family: "D", group: "D2. Хуйвалдаан, ашиг сонирхол",
    title: "Нэг тендерт холбоотой этгээдүүд (ижил захирал, хувьцаа эзэмшигч, хаяг, утас) оролцсон",
    kind: "LEGAL", weight: 3, critical: true,
    high: "Нэг тендерийн ≥ 2 оролцогч ижил захирал/эзэмшигчтэй", medium: "Зөвхөн хаяг эсвэл утас давхардсан",
    legalBasis: "ТБОНӨХБАҮХАтХ 7.1.3, 7.1.5",
    state: "needs-data", ruleIds: [], needs: NEED_REGISTRY,
  },
  {
    code: "D2.2", family: "D", group: "D2. Хуйвалдаан, ашиг сонирхол",
    title: "Тендерийн өмнө үнэ тохирсон шинжтэй: үнийн саналууд хэт ойр, эсвэл тогтмол зөрүүтэй",
    kind: "RISK", weight: 2, critical: false,
    high: "≥ 3 санал, хэлбэлзлийн коэффициент < 2%", medium: "Хэлбэлзлийн коэффициент 2-5%",
    legalBasis: "ТБОНӨХБАҮХАтХ 7.1.4, 48.8",
    state: "live", ruleIds: ["bid-prices-clustered"], needs: null,
  },
  {
    code: "D2.3", family: "D", group: "D2. Хуйвалдаан, ашиг сонирхол",
    title: "Ижил бүлэг компаниуд ээлжлэн ялдаг",
    kind: "RISK", weight: 2, critical: false,
    high: "Ижил ≥ 3 компани ≥ 3 тендерт хамт оролцож, ялагч нь ээлжилдэг",
    medium: "Ижил бүлэг 2 тендерт ээлжилсэн",
    legalBasis: "ТБОНӨХБАҮХАтХ 7.1.4",
    state: "needs-data", ruleIds: [],
    needs: "Тендер бүрийн бүрэн оролцогчдын жагсаалт. Одоогийн 65 саналаар хэв маяг тогтоох боломжгүй.",
  },
  {
    code: "D2.4", family: "D", group: "D2. Хуйвалдаан, ашиг сонирхол",
    title: "Техникийн тодорхойлолтыг боловсруулсан зөвлөх өөрөө оролцсон",
    kind: "LEGAL", weight: 3, critical: true,
    high: "Тодорхойлолт боловсруулсан этгээд оролцогч/ялагч", medium: null,
    legalBasis: "ТБОНӨХБАҮХАтХ 7.1.7",
    state: "needs-data", ruleIds: [], needs: "Зөвлөх үйлчилгээний гэрээний мэдээлэл.",
  },
  {
    code: "D2.5", family: "D", group: "D2. Хуйвалдаан, ашиг сонирхол",
    title: "Шалгарсан компани ИТХ-ын төлөөлөгч, Засаг дарга, шийдвэр гаргагч, үнэлгээний хорооны гишүүнтэй холбоотой",
    kind: "LEGAL", weight: 3, critical: true,
    high: "Эзэмшигч/захирал нь захиалагчийн албан тушаалтан эсвэл түүний хамаарал бүхий этгээд", medium: null,
    legalBasis: "ТБОНӨХБАҮХАтХ 52.1, 52.4",
    state: "needs-data", ruleIds: [], needs: NEED_REGISTRY,
  },
  {
    code: "D3.1", family: "D", group: "D3. Компанийн профайл",
    title: "Компани 3 жилээс бага хугацаанд үйл ажиллагаа явуулсан ч туршлагын шаардлагыг хангасан гэж шалгарсан",
    kind: "RISK", weight: 2, critical: false,
    high: "Байгуулагдаад < 1 жил", medium: "1-3 жил",
    legalBasis: "ТБОНӨХБАҮХАтХ 17.2",
    state: "needs-data", ruleIds: [], needs: "Улсын бүртгэлийн үүсгэн байгуулагдсан огноо (регистрийн дугаараар хайж болно).",
  },
  {
    code: "D3.2", family: "D", group: "D3. Компанийн профайл",
    title: "Компанийн өмнөх гэрээний хамгийн их дүнгээс хэд дахин том гэрээ авсан",
    kind: "RISK", weight: 1, critical: false,
    high: "Өмнөх хамгийн том гэрээнээс ≥ 5 дахин", medium: "3-5 дахин",
    legalBasis: "Статистик",
    state: "live", ruleIds: ["contract-far-above-supplier-history"], needs: null,
  },
  {
    code: "D3.3", family: "D", group: "D3. Компанийн профайл",
    title: "Нэг компани тухайн дүүргийн тухайн ангиллын зардлын өндөр хувийг авсан",
    kind: "RISK", weight: 2, critical: false,
    high: "Тухайн оны ангиллын зардлын ≥ 50%", medium: "30-50%",
    legalBasis: "IMF WP/22/94",
    state: "live", ruleIds: ["supplier-category-share"], needs: null,
  },
  {
    code: "D3.4", family: "D", group: "D3. Компанийн профайл",
    title: "Нэг компани ижил төрлийн ажил, бараа, үйлчилгээнд олон удаа шалгарсан",
    kind: "RISK", weight: 2, critical: false,
    high: "Нэг захиалагчаас ижил ангилалд жилд ≥ 3 гэрээ", medium: "Жилд 2 гэрээ",
    legalBasis: "Статистик",
    state: "live", ruleIds: ["supplier-repeat-in-category"], needs: null,
  },
  {
    code: "D3.5", family: "D", group: "D3. Компанийн профайл",
    title: "Шалгарсан компанийн туршлага тендерийн ерөнхий шаардлагыг хангаагүй",
    kind: "RISK", weight: 2, critical: false,
    high: "Сүүлийн 3 жилд ижил төрлийн гэрээ огт байхгүй",
    medium: "Ижил төрлийн гэрээ бий ч дүн нь шаардсанаас бага",
    legalBasis: "ТБОНӨХБАҮХАтХ 17.2",
    state: "needs-data", ruleIds: [], needs: "Тендер бүрийн туршлагын шаардлага.",
  },
  {
    code: "D3.6", family: "D", group: "D3. Компанийн профайл",
    title: "Компанийн өмнөх гэрээний гүйцэтгэл муу байсан ч дахин шалгарсан",
    kind: "RISK", weight: 2, critical: false,
    high: "Өмнөх гэрээ цуцлагдсан, хүлээлгэн өгөөгүй, эсвэл аудитаар зөрчил илэрсэн",
    medium: "Өмнөх гэрээний хугацаа хэтэрсэн, алданги тооцогдсон",
    legalBasis: "Статистик; ҮАГ-ын аудитын тайлан",
    state: "live", ruleIds: ["supplier-earlier-contract-unfinished"], needs: null,
  },

  // ---------------------------------------------------- E. Үнэ ба санхүүжилт
  {
    code: "E1.1", family: "E", group: "E1. Үнэ, санхүүжилт",
    title: "Гэрээний үнэ төсөвт өртгийн 98-100%",
    kind: "RISK", weight: 2, critical: false,
    high: "Гэрээ ÷ төсөвт өртөг = 98-100%", medium: "95-98%",
    legalBasis: "IMF WP/22/94",
    state: "live", ruleIds: ["contract-near-tender-budget"], needs: null,
  },
  {
    code: "E1.2", family: "E", group: "E1. Үнэ, санхүүжилт",
    title: "Гэрээний үнэ төсөвт өртгөөс их",
    kind: "RISK", weight: 2, critical: false,
    high: "Гэрээ ÷ төсөвт өртөг > 100%", medium: null,
    legalBasis: "IMF WP/22/94",
    state: "live", ruleIds: ["contract-above-tender-budget"], needs: null,
  },
  {
    code: "E1.3", family: "E", group: "E1. Үнэ, санхүүжилт",
    title: "Санхүүжилтийн нийт дүн гэрээний дүнгээс их",
    kind: "LEGAL", weight: 3, critical: false,
    high: "Нийт санхүүжилт > гэрээний дүн", medium: null,
    legalBasis: "Өгөгдлийн логик; ТБОНӨХБАҮХАтХ 40.1-40.2",
    state: "live", ruleIds: ["funding-above-contract"], needs: null,
  },
  {
    code: "E1.4", family: "E", group: "E1. Үнэ, санхүүжилт",
    title: "Ажлын явц хоцорсон байхад санхүүжилтийн ихэнхийг олгосон",
    kind: "RISK", weight: 2, critical: false,
    high: "≥ 80% олгосон бөгөөд явц < 50%, эсвэл ажил хүлээлгэн өгөөгүй байхад 100% төлсөн",
    medium: "≥ 50% олгосон, явц < 25%",
    legalBasis: "Статистик",
    state: "not-planned", ruleIds: [],
    needs: "Ажлын биет гүйцэтгэлийн хувь. Бидний бүх тайлан санхүүгийн гүйцэтгэл тул аль ч дүрэм түүнийг биет гүйцэтгэл гэж уншихыг хориглосон (SPEC.md).",
  },

  // -------------------------------------------------- F. Гэрээний өөрчлөлт
  {
    code: "F1.1", family: "F", group: "F1. Гэрээний өөрчлөлт",
    title: "Гэрээг гуравдагч этгээдэд шилжүүлсэн",
    kind: "LEGAL", weight: 3, critical: false,
    high: "Гүйцэтгэгч өөрчлөгдсөн", medium: null,
    legalBasis: "ТБОНӨХБАҮХАтХ 40.2.2",
    state: "needs-data", ruleIds: [], needs: "Гэрээний гүйцэтгэгч өөрчлөгдсөн түүх.",
  },
  {
    code: "F1.2", family: "F", group: "F1. Гэрээний өөрчлөлт",
    title: "Гэрээний хугацааг олон удаа сунгасан",
    kind: "RISK", weight: 1, critical: false,
    high: "≥ 3 удаа сунгасан", medium: "2 удаа",
    legalBasis: "ТБОНӨХБАҮХАтХ 40.1",
    state: "needs-data", ruleIds: [], needs: NEED_AMENDMENTS,
  },

  // ------------------------------------------------------ G. Ил тод байдал
  {
    code: "G1.1", family: "G", group: "G1. Мэдээллийн бүрэн байдал",
    title: "Төсөвт тусгагдсан ч худалдан авах төлөвлөгөөнд байхгүй",
    kind: "LEGAL", weight: 2, critical: false,
    high: "Төсвийн мөр төлөвлөгөөнд олдохгүй", medium: null,
    legalBasis: "ТБОНӨХБАҮХАтХ 44.3-44.4",
    state: "needs-data", ruleIds: [], needs: "Батлагдсан худалдан авах ажиллагааны төлөвлөгөө.",
  },
  {
    code: "G1.2", family: "G", group: "G1. Мэдээллийн бүрэн байдал",
    title: "Тендерийн урилга цахим системд нийтлэгдээгүй",
    kind: "LEGAL", weight: 3, critical: false,
    high: "Гэрээ байгаа ч урилга олдохгүй", medium: null,
    legalBasis: "ТБОНӨХБАҮХАтХ 18.1",
    state: "live", ruleIds: ["contract-without-tender"], needs: null,
  },
  {
    code: "G1.3", family: "G", group: "G1. Мэдээллийн бүрэн байдал",
    title: "Тендер нээсэн үр дүн нийтлэгдээгүй",
    kind: "LEGAL", weight: 1, critical: false,
    high: "Нээлтийн тэмдэглэл олдохгүй", medium: null,
    legalBasis: "ТБОНӨХБАҮХАтХ 23.2",
    state: "live", ruleIds: ["tender-opening-not-published"], needs: null,
  },
  {
    code: "G1.4", family: "G", group: "G1. Мэдээллийн бүрэн байдал",
    title: "Шалгаруулалтын мэдэгдэл нийтлэгдээгүй",
    kind: "LEGAL", weight: 2, critical: false,
    high: "Мэдэгдэл олдохгүй", medium: null,
    legalBasis: "ТБОНӨХБАҮХАтХ 28.3",
    state: "needs-data", ruleIds: [], needs: "«Хайсан, олдоогүй» гэсэн тодорхой тэмдэглэгээ. Мэдэгдлийн огнооны багана нэмэгдсэн ч хоосон нүд нь «мэдэхгүй» гэсэн үг болохоос «нийтлэгдээгүй» гэсэн үг биш.",
  },
  {
    code: "G1.5", family: "G", group: "G1. Мэдээллийн бүрэн байдал",
    title: "Шалгаруулалтын дараах мэдээлэл 5 ажлын өдрийн дотор нийтлэгдээгүй",
    kind: "LEGAL", weight: 1, critical: false,
    high: "Огт нийтлэгдээгүй", medium: "Хугацаа хэтрүүлж нийтэлсэн",
    legalBasis: "ТБОНӨХБАҮХАтХ 29.2",
    state: "live", ruleIds: ["award-notice-late"], needs: null,
  },
  {
    code: "G1.6", family: "G", group: "G1. Мэдээллийн бүрэн байдал",
    title: "Гэрээ нийтлэгдээгүй",
    kind: "LEGAL", weight: 3, critical: false,
    high: "Санхүүжилт байгаа ч гэрээ олдохгүй", medium: null,
    legalBasis: "ТБОНӨХБАҮХАтХ 39.4",
    state: "live", ruleIds: ["funding-without-contract"], needs: null,
  },
  {
    code: "G1.7", family: "G", group: "G1. Мэдээллийн бүрэн байдал",
    title: "Өгөгдөл нээлттэй (машинаар уншигдах) хэлбэрээр биш",
    kind: "LEGAL", weight: 1, critical: false,
    high: "Зөвхөн скан зураг/PDF", medium: "Хэсэгчлэн машинаар уншигдана",
    legalBasis: "ТБОНӨХБАҮХАтХ 9.2",
    state: "not-planned", ruleIds: [],
    needs: "Баримтын форматын талбар. Энэ нь төслийн эрсдэл биш, эх сурвалжийн шинж тул индекст оруулах нь эргэлзээтэй.",
  },
  {
    code: "G1.8", family: "G", group: "G1. Мэдээллийн бүрэн байдал",
    title: "Тендерт гомдол гаргасан",
    kind: "RISK", weight: 1, critical: false,
    high: "Гомдол үндэслэлтэй гэж шийдвэрлэсэн, эсвэл ≥ 2 гомдол", medium: "1 гомдол",
    legalBasis: "ТБОНӨХБАҮХАтХ 57.1",
    state: "needs-data", ruleIds: [], needs: NEED_COMPLAINTS,
  },
  {
    code: "G1.9", family: "G", group: "G1. Мэдээллийн бүрэн байдал",
    title: "Төсөвт ажил нь тусгагдсан мөртлөө тендер зарлагдаагүй",
    kind: "LEGAL", weight: 3, critical: false,
    high: "Санхүүжилт олгосон эсвэл гэрээ байгуулсан ч тендер олдохгүй",
    medium: "Төсөв батлагдаад 6 сараас дээш хугацаанд тендер зарлагдаагүй",
    legalBasis: "ТБОНӨХБАҮХАтХ 18.1, 44.3",
    state: "live", ruleIds: ["budget-without-tender"], needs: null,
  },
];

export const CATALOGUE_BY_CODE = new Map(INDICATOR_CATALOGUE.map((e) => [e.code, e]));

/** The indicators a rule scores today. */
export const LIVE_INDICATORS = INDICATOR_CATALOGUE.filter((e) => e.state === "live");

/** How many indicators each category has in the workbook, and how many are live. */
export function familyCounts(family: IndicatorFamily): { total: number; live: number } {
  const entries = INDICATOR_CATALOGUE.filter((e) => e.family === family);
  return { total: entries.length, live: entries.filter((e) => e.state === "live").length };
}
