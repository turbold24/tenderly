/**
 * The methodology page's content: for every rule, what it compares, with the
 * thresholds read from config.ts so the page cannot drift from the rules,
 * when it cannot be computed, and the closest indicator in Cardinal, the
 * Open Contracting Partnership's red-flag library
 * (https://cardinal.readthedocs.io, indicator names checked 2026-11-26).
 *
 * `indicator` is null where Cardinal has no counterpart. A rule is only
 * mapped to an indicator that measures the same thing or, with a note, a
 * nearby one; nothing is mapped by guesswork.
 */
import { SIGNAL_CONFIG as C } from "./config";

export type MethodologyEntry = {
  ruleId: string;
  /** What fires the rule, in words, with the actual thresholds. */
  formula: string;
  /** When the rule returns "Тооцох боломжгүй". */
  notComputable: string;
  indicator: { code: string; name: string; url: string; note: string } | null;
  /** Why there is no indicator, when there is none. */
  noIndicator?: string;
};

const BIDDING_MINIMUMS = Object.entries(C.minBiddingWorkingDays)
  .map(([method, days]) => `«${method}» ${days}`)
  .join(", ");

const cardinal = (code: string) => `https://cardinal.readthedocs.io/en/latest/cli/indicators/R/${code.slice(1)}.html`;
const DATA_QUALITY = "Эрсдэлийн үзүүлэлт биш, өгөгдлийн бүрдлийн тэмдэглэл тул харгалзах үзүүлэлт байхгүй.";
const NOT_IN_CARDINAL = "Cardinal санд харгалзах үзүүлэлт алга.";

export const METHODOLOGY: MethodologyEntry[] = [
  {
    ruleId: "tender-unverified",
    formula: "Төсөл төсвийн мөртэй боловч «Баталгаажсан» төлөвтэй тендер нэг ч холбогдоогүй.",
    notComputable: "Төсвийн мөр байхгүй үед.",
    indicator: null,
    noIndicator: DATA_QUALITY,
  },
  {
    ruleId: "progress-stale",
    formula: `Гэрээ эхэлсэн, хүлээлгэн өгөөгүй бөгөөд санхүүжилтийн гүйцэтгэлийн сүүлийн тайлан байхгүй, эсвэл өгөгдлийн огнооноос ${C.progressStaleDays} хоногоос өмнөх. Зөвхөн тайлангийн огноог харна, хувийг харахгүй.`,
    notComputable: "Гэрээ байхгүй, эсвэл гэрээний эхлэх огноо байхгүй үед.",
    indicator: null,
    noIndicator: DATA_QUALITY,
  },
  {
    ruleId: "weak-competition-near-budget",
    formula: `Саналын жагсаалт бүрэн, яг нэг санал хүчинтэй, мөн гэрээний дүн ÷ тендерийн төсөвт өртөг ≥ ${C.nearBudgetPercent}%.`,
    notComputable: "Саналын жагсаалт бүрэн биш, гэрээ эсвэл тендерийн төсөвт өртөг байхгүй, нэг тендерт хэд хэдэн гэрээ холбогдсон үед.",
    indicator: {
      code: "R018",
      name: "Single bid received",
      url: cardinal("R018"),
      note: "Ганц санал ирсэн гэдэг хэсэг нь таарна. Tenderly нэмж гэрээний дүн төсөвт ойр байхыг шаардана.",
    },
  },
  {
    ruleId: "possibly-overdue",
    formula: "Гэрээний дуусах огноо (сунгасан бол сунгасан огноо) өгөгдлийн огнооноос өмнө бөгөөд хүлээлцсэн баримт бүртгэгдээгүй.",
    notComputable: "Гэрээ байхгүй, эсвэл дуусах огноо байхгүй үед.",
    indicator: null,
    noIndicator: DATA_QUALITY,
  },
  {
    ruleId: "short-bidding-window",
    formula: `Тендер зарласан огнооноос нээсэн огноо хүртэлх ажлын өдөр нь тухайн худалдан авах аргын доод хугацаанаас бага: ${BIDDING_MINIMUMS}. Ажлын өдөрт бямба, ням гарагийг оруулаагүй; нийтийн амралтын өдрийг хасаагүй. Доод хугацааг хуульд заасан хугацаанаас ажлын нэг өдрөөр бага авсан, учир нь зарласан өдрийг тоолох эсэх нь эх сурвалжид өөр өөр.`,
    notComputable: "Аль нэг огноо байхгүй, нээсэн огноо зарласан огнооноос өмнө бичигдсэн, арга бүртгэгдээгүй, эсвэл тухайн аргад доод хугацаа тогтоогоогүй үед (жишээ нь онцгой журам).",
    indicator: {
      code: "R003",
      name: "Short submission period",
      url: cardinal("R003"),
      note: "Ижил хэмжүүр. Cardinal бүх тендерт нэг босго (анхдагч нь 15 хоног) хэрэглэдэг, Tenderly аргаар нь ялгаж ажлын өдрөөр тоолно.",
    },
  },
  {
    ruleId: "contract-above-tender-budget",
    formula: "Гэрээний дүн холбогдсон тендерийнхээ төсөвт өртгөөс их. Тэнцүү бол илрэхгүй.",
    notComputable: "Гэрээ тендертэй холбогдоогүй, тендерийн төсөвт өртөг байхгүй, эсвэл нэг тендерт хэд хэдэн гэрээ холбогдсон үед.",
    indicator: null,
    noIndicator: NOT_IN_CARDINAL,
  },
  {
    ruleId: "contract-before-tender-opening",
    formula: "Гэрээ байгуулсан огноо холбогдсон тендерийнхээ нээсэн огнооноос өмнө.",
    notComputable: "Гэрээ тендертэй холбогдоогүй, аль нэг огноо байхгүй, эсвэл нэг тендерт хэд хэдэн гэрээ холбогдсон үед.",
    indicator: null,
    noIndicator: NOT_IN_CARDINAL,
  },
  {
    ruleId: "winner-not-lowest-bid",
    formula: "Саналын жагсаалт бүрэн, яг нэг санал шалгарсан, мөн шалгарсан саналаас бага үнэтэй хүчинтэй санал байгаа.",
    notComputable: "Саналын жагсаалт бүрэн биш, шалгарсан санал байхгүй эсвэл хэд хэд, хүчинтэй саналын үнэ дутуу үед.",
    indicator: {
      code: "R036",
      name: "Lowest bid disqualified",
      url: cardinal("R036"),
      note: "Ойролцоо боловч ижил биш: Cardinal хамгийн бага санал хасагдсаныг, Tenderly хасагдаагүй бага үнэтэй санал шалгараагүйг харна.",
    },
  },
  {
    ruleId: "repeat-winner",
    formula: `Нийлүүлэгч ${C.repeatWinnerMinProjects}-оос доошгүй төсөлд гэрээтэй, мөн гэрээнүүдийнх нь дүн бүртгэгдсэн бүх гэрээний дүнгийн ${C.repeatWinnerSharePercent}%-иас багагүй.`,
    notComputable: `Бүртгэгдсэн гэрээ ${C.repeatWinnerMinContracts}-аас цөөн, нийлүүлэгч гэрээгүй, эсвэл төстэй нэртэй нийлүүлэгчийн гэрээг нэмбэл дүн өөрчлөгдөх үед.`,
    indicator: null,
    noIndicator: NOT_IN_CARDINAL,
  },
];
