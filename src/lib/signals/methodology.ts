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
import { SIGNAL_CONFIG, SIGNAL_CONFIG as C } from "./config";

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
    formula: `Тендер зарласан огнооноос нээсэн огноо хүртэлх ажлын өдөр нь тухайн худалдан авах аргын доод хугацаанаас бага: ${BIDDING_MINIMUMS}. Ажлын өдөрт бямба, ням гарагийг оруулаагүй; нийтийн амралтын өдрийг хасаагүй. Доод хугацаа нь хуульд заасан хугацаа өөрөө (баг хамтран тогтоосон индикаторын хүснэгтийн дагуу).`,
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
    formula: "Саналын жагсаалт бүрэн, яг нэг санал шалгарсан, мөн шалгарсан саналаас бага үнэтэй хүчинтэй санал байгаа (өндөр); эсвэл шалгарсан саналаас бага үнэтэй санал зөвхөн хасагдсан саналуудын дунд байгаа (дунд). Үндсэн индексийн Ү7.",
    notComputable: "Саналын жагсаалт бүрэн биш, шалгарсан санал байхгүй эсвэл хэд хэд, хүчинтэй саналын үнэ дутуу үед. Үнэтэй санал 2-оос цөөн бол харьцуулах зүйлгүй тул хамаарахгүй (Х).",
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
  {
    ruleId: "long-bidding-window",
    formula: `Тендер зарласнаас нээх хүртэлх ажлын өдөр нь ижил аргаар зарласан бүх тендерийн медианаас ${C.longBiddingWindow.high} дахин буюу түүнээс их (өндөр), эсвэл ${C.longBiddingWindow.medium}-${C.longBiddingWindow.high} дахин (дунд).`,
    notComputable: `Арга бүртгэгдээгүй, аль нэг огноо байхгүй, огноо нь эсрэгээрээ бичигдсэн, эсвэл тухайн аргаар зарласан тендер ${C.longBiddingWindow.minSameMethod}-аас цөөн (медиан утгагүй) үед.`,
    indicator: null,
    noIndicator: NOT_IN_CARDINAL,
  },
  {
    ruleId: "funding-before-contract",
    formula: "Санхүүжилтийн гүйцэтгэлийн тайлангийн огноо нь төслийн хамгийн эрт байгуулсан гэрээний огнооноос өмнө.",
    notComputable: "Гэрээ байхгүй, гэрээ байгуулсан огноо байхгүй, эсвэл санхүүжилтийн тайлан байхгүй үед.",
    indicator: null,
    noIndicator: NOT_IN_CARDINAL,
  },
  {
    ruleId: "year-end-tender",
    formula: "Тендер 12-р сард зарлагдсан (өндөр), эсвэл 11-р сард (дунд). Хуулийн 35.1.1-д жилийн эцсийн дутагдлыг яаралтай байдлын үндэслэл болгохыг хориглосон.",
    notComputable: "Тендер зарласан огноо байхгүй үед.",
    indicator: null,
    noIndicator: NOT_IN_CARDINAL,
  },
  {
    ruleId: "non-open-method",
    formula: "Худалдан авах арга нь шууд гэрээ эсвэл хязгаарлагдмал тендер (өндөр), эсвэл харьцуулалтын арга (дунд). Аргыг эх сурвалжийн бичсэн үгээр таних тул танихгүй арга илрэхгүй.",
    notComputable: "Тендерийн худалдан авах арга бүртгэгдээгүй үед.",
    indicator: null,
    noIndicator: NOT_IN_CARDINAL,
  },
  {
    ruleId: "single-bidder",
    formula: `Тендерт оролцсон нь ${C.bidderCount.high} оролцогч (өндөр), эсвэл ${C.bidderCount.medium} (дунд). Оролцогчийн тоог эх сурвалжийн бичсэн тоогоор, байхгүй бол зөвхөн «бүрэн» гэж тэмдэглэсэн саналын жагсаалтаар тоолно.`,
    notComputable: "Оролцогчийн тоо эх сурвалжид байхгүй бөгөөд саналын жагсаалт бүрэн эсэх нь тодорхойгүй үед.",
    indicator: {
      code: "R018",
      name: "Single bid received",
      url: cardinal("R018"),
      note: "Ижил хэмжүүр. Tenderly нэмж хоёр оролцогчтойг «дунд» гэж тэмдэглэнэ.",
    },
  },
  {
    ruleId: "most-bidders-eliminated",
    formula: `Бүрэн саналын жагсаалтад ${C.eliminatedSharePercent.minBidders}-аас доошгүй санал байж, хасагдсан нь ${C.eliminatedSharePercent.high}%-иас дээш (өндөр) эсвэл ${C.eliminatedSharePercent.medium}-${C.eliminatedSharePercent.high}% (дунд).`,
    notComputable: `Саналын жагсаалт бүрэн биш, санал ${C.eliminatedSharePercent.minBidders}-аас цөөн, эсвэл аль нэг саналын үнэлгээний дүн тодорхойгүй үед.`,
    indicator: null,
    noIndicator: NOT_IN_CARDINAL,
  },
  {
    ruleId: "bid-prices-clustered",
    formula: `${C.bidSpreadPercent.minBids}-аас доошгүй санал бүгд үнэтэй бөгөөд үнийн хэлбэлзлийн коэффициент (стандарт хазайлт ÷ дундаж) ${C.bidSpreadPercent.high}%-иас бага (өндөр) эсвэл ${C.bidSpreadPercent.high}-${C.bidSpreadPercent.medium}% (дунд).`,
    notComputable: `Аль нэг саналын үнэ дутуу, эсвэл бүрэн биш жагсаалтад ${C.bidSpreadPercent.minBids}-аас цөөн санал байгаа үед. Бүрэн жагсаалтад санал ${C.bidSpreadPercent.minBids}-аас цөөн бол хамаарахгүй (Х).`,
    indicator: null,
    noIndicator: NOT_IN_CARDINAL,
  },
  {
    ruleId: "contract-near-tender-budget",
    formula: `Гэрээний дүн ÷ тендерийн төсөвт өртөг нь ${C.contractToBudgetPercent.high}-100% (өндөр) эсвэл ${C.contractToBudgetPercent.medium}-${C.contractToBudgetPercent.high}% (дунд). 100%-иас дээш нь энэ биш, «дүн хэтэрсэн» үзүүлэлт (Ү13). Гэрээ бүртгэгдээгүй бол шалгарсан саналын үнийг тендерийн төсөвт өртөгтэй харьцуулна.`,
    notComputable: "Гэрээ тендертэй холбогдоогүй, тендерийн төсөвт өртөг байхгүй, нэг тендерт хэд хэдэн гэрээ холбогдсон, эсвэл гэрээ ч, үнэтэй шалгарсан санал ч байхгүй үед.",
    indicator: null,
    noIndicator: NOT_IN_CARDINAL,
  },
  {
    ruleId: "contract-far-above-supplier-history",
    formula: `Гэрээний дүн нь тухайн нийлүүлэгчийн энд бүртгэгдсэн, өмнө байгуулсан хамгийн том гэрээнээс ${C.contractJump.high} дахин буюу түүнээс их (өндөр) эсвэл ${C.contractJump.medium}-${C.contractJump.high} дахин (дунд). Зөвхөн энэ сайтад бүртгэгдсэн гэрээтэй харьцуулна.`,
    notComputable: "Гэрээ байгуулсан огноо байхгүй, эсвэл тухайн нийлүүлэгчийн өмнөх гэрээ энд бүртгэгдээгүй үед.",
    indicator: null,
    noIndicator: NOT_IN_CARDINAL,
  },
  {
    ruleId: "supplier-earlier-contract-unfinished",
    formula: "Энэ гэрээг байгуулах үед тухайн нийлүүлэгчийн өмнөх гэрээний хугацаа (сунгасан бол сунгасан огноо) дууссан ч хүлээлцсэн баримт бүртгэгдээгүй байсан. Индикаторын «өндөр» нөхцөл (гэрээ цуцлагдсан, аудитын зөрчил) нь бидэнд байхгүй өгөгдөл тул энэ дүрэм 0.5-аас дээш оноо өгөхгүй.",
    notComputable: "Гэрээ байгуулсан огноо байхгүй, өмнөх гэрээ байхгүй, эсвэл өмнөх гэрээнүүдийн дуусах огноо байхгүй үед.",
    indicator: null,
    noIndicator: NOT_IN_CARDINAL,
  },
  {
    ruleId: "contract-without-tender",
    formula: "Төсөлд гэрээ бүртгэгдсэн, тендер нэг ч бүртгэгдээгүй, мөн тендерийн хайлтын төлөв «Хайсан, олдоогүй».",
    notComputable: "Гэрээ байхгүй, эсвэл тендерийг хайгаагүй үед. Хайгаагүйг «олдоогүй» гэж үзэхгүй.",
    indicator: null,
    noIndicator: NOT_IN_CARDINAL,
  },
  {
    ruleId: "tender-opening-not-published",
    formula: "Тендерийн саналын жагсаалт «тодорхойгүй» бөгөөд санал нэг ч бүртгэгдээгүй, өөрөөр хэлбэл нээлтийн тэмдэглэл олдоогүй.",
    notComputable: "Тендер байхгүй үед.",
    indicator: null,
    noIndicator: DATA_QUALITY,
  },
  {
    ruleId: "funding-without-contract",
    formula: "Санхүүжилтийн гүйцэтгэлийн тайлан бүртгэгдсэн, гэрээ нэг ч бүртгэгдээгүй, мөн гэрээний хайлтын төлөв «Хайсан, олдоогүй».",
    notComputable: "Санхүүжилтийн тайлан байхгүй, эсвэл гэрээг хайгаагүй үед.",
    indicator: null,
    noIndicator: NOT_IN_CARDINAL,
  },
  {
    ruleId: "budget-without-tender",
    formula: `Төсвийн мөр байгаа, тендер нэг ч бүртгэгдээгүй, тендерийн хайлтын төлөв «Хайсан, олдоогүй», мөн гэрээ эсвэл санхүүжилт бүртгэгдсэн, эсвэл хамгийн эрт төсвийн шийдвэрээс хойш ${C.tenderDelayMonths.high} сараас дээш өнгөрсөн (өндөр); ${C.tenderDelayMonths.medium}-${C.tenderDelayMonths.high} сар өнгөрсөн (дунд). Үндсэн индексийн Ү1.`,
    notComputable: "Төсвийн мөр байхгүй, эсвэл тендерийг хайгаагүй үед.",
    indicator: null,
    noIndicator: NOT_IN_CARDINAL,
  },
  {
    ruleId: "long-evaluation",
    formula: `Тендер нээсэн огнооноос шалгаруулсан огноо хүртэл ${C.maxEvaluationWorkingDays} ажлын өдрөөс урт. Энэ нь сунгалттай үеийн дээд хязгаар тул сунгалтын бүртгэлгүйгээр ч тооцогдоно.`,
    notComputable: "Нээсэн эсвэл шалгаруулсан огноо байхгүй, эсвэл шалгаруулсан огноо нээсэн огнооноос өмнө бичигдсэн үед.",
    indicator: null,
    noIndicator: NOT_IN_CARDINAL,
  },
  {
    ruleId: "short-evaluation",
    formula: `${C.shortEvaluation.minBidders}-аас доошгүй оролцогчтой тендерийг нээснээс хойш ажлын ${C.shortEvaluation.high} өдөрт (өндөр) эсвэл ${C.shortEvaluation.medium} өдөрт (дунд) шалгаруулсан.`,
    notComputable: "Нээсэн эсвэл шалгаруулсан огноо байхгүй, огноо эсрэгээрээ бичигдсэн, эсвэл оролцогчийн тоо тодорхойгүй үед.",
    indicator: null,
    noIndicator: NOT_IN_CARDINAL,
  },
  {
    ruleId: "contract-soon-after-notice",
    formula: `Шалгаруулалтын мэдэгдэл нийтэлснээс хойш ажлын ${C.minDaysNoticeToContract} өдөр хүрэхээс өмнө гэрээ байгуулсан. Хуулийн 30.2-т заасны дагуу нэг оролцогчтой тендер болон шууд гэрээнд энэ хугацаа хамаарахгүй тул тэдгээрт илрэхгүй.`,
    notComputable: "Гэрээ тендертэй холбогдоогүй, мэдэгдлийн эсвэл гэрээний огноо байхгүй, эсвэл мэдэгдэл гэрээнээс хойш бичигдсэн үед.",
    indicator: null,
    noIndicator: NOT_IN_CARDINAL,
  },
  {
    ruleId: "award-notice-late",
    formula: `Тендер шалгаруулснаас хойш мэдэгдлийг нийтлэх хүртэл ажлын ${C.maxDaysAwardToNotice} өдрөөс урт хугацаа өнгөрсөн. Индикаторын «өндөр» нөхцөл нь «огт нийтлэгдээгүй» бөгөөд хоосон огноо «мэдэхгүй» гэсэн үг тул энэ дүрэм 0.5-аас дээш оноо өгөхгүй.`,
    notComputable: "Шалгаруулсан эсвэл мэдэгдлийн огноо байхгүй, эсвэл мэдэгдэл шалгаруулалтаас өмнө бичигдсэн үед.",
    indicator: null,
    noIndicator: DATA_QUALITY,
  },
  {
    ruleId: "supplier-category-share",
    formula: `Тухайн ангилал, тухайн санхүүгийн жилд бүртгэгдсэн бүх гэрээний дүнд энэ нийлүүлэгчийн эзлэх хувь ${C.categorySharePercent.high}%-иас дээш (өндөр) эсвэл ${C.categorySharePercent.medium}-${C.categorySharePercent.high}% (дунд). Зөвхөн энэ сайтад бүртгэгдсэн гэрээг тооцно.`,
    notComputable: `Тендерийн ангилал бүртгэгдээгүй, эсвэл тухайн ангилал, жилд ${C.categoryMinContracts}-аас цөөн гэрээ бүртгэгдсэн үед.`,
    indicator: null,
    noIndicator: NOT_IN_CARDINAL,
  },
  {
    ruleId: "supplier-repeat-in-category",
    formula: `Нэг захиалагч нэг нийлүүлэгчтэй нэг ангилалд нэг жилд ${C.repeatInCategory.high} буюу түүнээс олон гэрээ (өндөр) эсвэл ${C.repeatInCategory.medium} гэрээ (дунд) байгуулсан.`,
    notComputable: `Тендерийн ангилал эсвэл захиалагч бүртгэгдээгүй, эсвэл тухайн ангилал, жилд ${C.categoryMinContracts}-аас цөөн гэрээ бүртгэгдсэн үед.`,
    indicator: null,
    noIndicator: NOT_IN_CARDINAL,
  },
  {
    ruleId: "funding-above-contract",
    formula: "Олгогдсон нийт санхүүжилт нь бүртгэгдсэн гэрээнүүдийн нийт дүнгээс их. Тайлангийн дүн нь тухайн хуанлийн жилийн хуримтлагдсан тоо тул жил бүрийн сүүлийн тайланг авч, жилүүдийг нэмнэ.",
    notComputable: "Гэрээ байхгүй, санхүүжилтийн тайлан байхгүй, эсвэл аль нэг жилийн сүүлийн тайланд олгогдсон дүн бүртгэгдээгүй үед.",
    indicator: null,
    noIndicator: NOT_IN_CARDINAL,
  },
  {
    ruleId: "supplier-blacklisted",
    formula: "Гэрээ байгуулсан огноонд гүйцэтгэгчийн улсын бүртгэлийн дугаар хар жагсаалтын хүчинтэй мөрөнд байсан. Зөвхөн бүртгэлийн дугаараар тулгана: нэрээр тулгах нь компанийн нэр хүндэд халдах эрсдэлтэй тул хийхгүй.",
    notComputable: "Гэрээ байхгүй, хар жагсаалт бүртгэгдээгүй (жагсаалтгүйгээр «байхгүй» гэж хэлэх боломжгүй), гүйцэтгэгчийн бүртгэлийн дугаар байхгүй, эсвэл гэрээний огноо байхгүй үед.",
    indicator: null,
    noIndicator: NOT_IN_CARDINAL,
  },
  {
    ruleId: "contract-during-complaint",
    formula: "Гэрээ байгуулсан огноо нь тухайн тендерийн гомдол гаргасан огнооноос хойш бөгөөд түүнийг шийдвэрлэсэн огнооноос өмнө (эсвэл гомдол хараахан шийдэгдээгүй).",
    notComputable: "Гэрээ байхгүй, тендертэй холбогдоогүй, гэрээний огноо байхгүй, эсвэл тухайн тендерийн гомдлын бүртгэлийг шалгаагүй үед.",
    indicator: null,
    noIndicator: NOT_IN_CARDINAL,
  },
  {
    ruleId: "tender-complaint",
    formula: `Тендерт ${SIGNAL_CONFIG.complaintCount.high} ба түүнээс олон гомдол гарсан, эсвэл аль нэг гомдлыг үндэслэлтэй гэж шийдвэрлэсэн (өндөр); нэг гомдол гарсан ч үндэслэлгүй гэж шийдсэн буюу буцаан авсан (дунд).`,
    notComputable: "Тендер байхгүй, эсвэл гомдлын бүртгэлийг шалгаагүй үед.",
    indicator: null,
    noIndicator: NOT_IN_CARDINAL,
  },
  {
    ruleId: "late-document-amendment",
    formula: `Тендерийн баримт бичгийг хамгийн сүүлд өөрчилсөн огнооноос тендер нээсэн огноо хүртэл ажлын ${C.lateAmendmentWorkingDays.high} буюу түүнээс цөөн өдөр (өндөр) эсвэл ${C.lateAmendmentWorkingDays.high + 1}-${C.lateAmendmentWorkingDays.medium} өдөр (дунд) байсан бөгөөд хүлээн авах хугацааг нэг ч удаа сунгаагүй. Нээсэн огноог эцсийн хугацаа гэж үзнэ.`,
    notComputable: "Өөрчилсөн эсвэл нээсэн огноо байхгүй, хугацааг хэдэн удаа сунгасан нь бүртгэгдээгүй, эсвэл сунгасан бүртгэл байгаа (өөрчлөлтийн өмнө эсвэл хойно сунгасныг ялгах боломжгүй) үед.",
    indicator: null,
    noIndicator: NOT_IN_CARDINAL,
  },
  {
    ruleId: "deadline-extended-repeatedly",
    formula: `Тендер хүлээн авах хугацааг ${C.deadlineExtensions.high} буюу түүнээс олон удаа (өндөр) эсвэл ${C.deadlineExtensions.medium} удаа (дунд) сунгасан.`,
    notComputable: "Тендер байхгүй, эсвэл хугацааг хэдэн удаа сунгасан нь бүртгэгдээгүй үед. Хоосон нүд «сунгаагүй» гэсэн үг биш.",
    indicator: null,
    noIndicator: NOT_IN_CARDINAL,
  },
  {
    ruleId: "evaluation-unextended-over-limit",
    formula: `Тендер нээсэн огнооноос шалгаруулсан огноо хүртэл ${C.maxEvaluationWorkingDaysUnextended} ажлын өдрөөс урт бөгөөд үнэлгээний хугацааг сунгаагүй гэж бүртгэгдсэн. Сунгасан үнэлгээг ${C.maxEvaluationWorkingDays} өдрийн хязгаартай «long-evaluation» дүрэм шалгана.`,
    notComputable: `Нээсэн эсвэл шалгаруулсан огноо байхгүй, огноо эсрэгээрээ бичигдсэн, эсвэл үнэлгээ ${C.maxEvaluationWorkingDaysUnextended} өдрөөс урт үргэлжилсэн ч сунгасан эсэх нь бүртгэгдээгүй үед.`,
    indicator: null,
    noIndicator: NOT_IN_CARDINAL,
  },
  {
    ruleId: "award-notice-not-found",
    formula: `Тендер шалгарсан, шалгаруулалтын мэдэгдлийг хайсан боловч олдоогүй («Хайсан, олдоогүй»), мөн шалгаруулснаас хойш ажлын ${C.maxDaysAwardToNotice} өдрөөс илүү хугацаа өнгөрсөн. Мэдэгдлийн огнооны хоосон нүд дангаараа энэ дүрмийг хэзээ ч илрүүлэхгүй.`,
    notComputable: "Тендер байхгүй, мэдэгдлийг хайгаагүй, эсвэл тендер шалгарсан гэж бүртгэгдээгүй үед.",
    indicator: null,
    noIndicator: DATA_QUALITY,
  },
  {
    ruleId: "retender-after-valid-bids",
    formula: "Дахин зарласан тендерийн өмнөх (анхны) тендерт шаардлага хангасан санал нэгээс доошгүй ирсэн байсан (дунд); дахин зарласан тендерт шалгарсан компани нь анхны тендерийн шаардлага хангасан оролцогчдын дунд байгаагүй бөгөөд анхны тендерийн саналын жагсаалт бүрэн (өндөр). Компанийг бүртгэлийн дугаар эсвэл нэрээр нь тулгана: аль нэг нь таарвал ижил компани гэж үзнэ.",
    notComputable: "Тендер байхгүй, тендер дахин зарласан эсэх нь бүртгэгдээгүй, анхны тендер бүртгэлд алга, эсвэл анхны тендерт шаардлага хангасан санал харагдахгүй ч саналын жагсаалт нь бүрэн биш үед.",
    indicator: null,
    noIndicator: NOT_IN_CARDINAL,
  },
  {
    ruleId: "young-supplier",
    formula: `Гүйцэтгэгч компани үүсгэн байгуулагдсанаас гэрээ байгуулсан огноо хүртэл бүтэн ${C.youngSupplierYears.high} жил болоогүй (өндөр) эсвэл ${C.youngSupplierYears.high}-${C.youngSupplierYears.medium} жил (дунд). Үүсгэн байгуулагдсан огноог улсын бүртгэлээс бүртгэлийн дугаараар нь авна.`,
    notComputable: "Гэрээ байхгүй, үүсгэн байгуулагдсан огноо эсвэл гэрээний огноо бүртгэгдээгүй үед.",
    indicator: null,
    noIndicator: NOT_IN_CARDINAL,
  },
  {
    ruleId: "contract-supplier-changed",
    formula: "Гэрээ байгуулснаас хойш гүйцэтгэгч өөр компани болж өөрчлөгдсөн гэж хүснэгтэд бүртгэгдсэн (supplier_changed = TRUE). Ийм мөрийн тайлбарт өөрчлөлтийг харуулсан баримтыг заавал бичнэ.",
    notComputable: "Гэрээ байхгүй, эсвэл гүйцэтгэгч өөрчлөгдсөн эсэх нь бүртгэгдээгүй үед. Хоосон нүд «өөрчлөгдөөгүй» гэсэн үг биш.",
    indicator: null,
    noIndicator: NOT_IN_CARDINAL,
  },
  {
    ruleId: "contract-extended-repeatedly",
    formula: `Гэрээний дуусах хугацааг ${C.contractExtensions.high} буюу түүнээс олон удаа (өндөр) эсвэл ${C.contractExtensions.medium} удаа (дунд) сунгасан.`,
    notComputable: "Гэрээ байхгүй, эсвэл хэдэн удаа сунгасан нь бүртгэгдээгүй үед.",
    indicator: null,
    noIndicator: NOT_IN_CARDINAL,
  },
  {
    ruleId: "late-opening",
    formula: `Тендер хүлээн авах эцсийн хугацаанаас (цаг, минуттай) тендер нээсэн цаг хүртэл ${C.maxMinutesDeadlineToOpening} минутаас урт хугацаа өнгөрсөн. Нээсэн цаг бүртгэгдээгүй ч нээсэн өдөр нь эцсийн хугацаанаас хойших өдөр бол мөн илэрнэ.`,
    notComputable: "Эцсийн хугацаа эсвэл нээсэн огноо байхгүй, нээсэн цаг бүртгэгдээгүй бөгөөд хоёр огноо нэг өдөр, эсвэл нээсэн цаг эцсийн хугацаанаас өмнө бичигдсэн үед.",
    indicator: null,
    noIndicator: NOT_IN_CARDINAL,
  },
  {
    ruleId: "cancellation-reason-not-found",
    formula: "Тендер шалгаруулалгүй дууссан (төлөв «Цуцлагдсан»), шалтгааныг нийтэлсэн баримтыг хайсан боловч олдоогүй («Хайсан, олдоогүй»). Төлөв дангаараа энэ дүрмийг хэзээ ч илрүүлэхгүй. Хүснэгтэд «бүх тендерээс татгалзсан» ба «цуцалсан»-ыг нэг төлөвөөр бичдэг тул ялгахгүй.",
    notComputable: "Тендер байхгүй, тендерийн төлөв тодорхойгүй, эсвэл шалгаруулалгүй дууссан тендерийн шалтгааныг хайгаагүй үед.",
    indicator: null,
    noIndicator: DATA_QUALITY,
  },
  {
    ruleId: "award-without-contract",
    formula: `Тендер шалгарсан (төлөв «Шалгарсан»), гэрээ нэг ч бүртгэгдээгүй, гэрээний хайлтын төлөв «Хайсан, олдоогүй», мөн шалгаруулсан огнооноос (байхгүй бол мэдэгдэл нийтэлсэн огнооноос) хойш ${C.contractDelayDays.high} ба түүнээс олон хоног (өндөр) эсвэл ${C.contractDelayDays.medium}-${C.contractDelayDays.high} хоног (дунд) өнгөрсөн. Үндсэн индексийн Ү1.`,
    notComputable: "Тендер байхгүй, шалгарсан тендер байхгүй, гэрээг хайгаагүй, эсвэл шалгаруулсан огноо бүртгэгдээгүй үед. Гэрээг хайгаагүй бол хэчнээн хугацаа өнгөрсөн ч тооцохгүй.",
    indicator: null,
    noIndicator: NOT_IN_CARDINAL,
  },
  {
    ruleId: "handover-not-found",
    formula: `Гэрээний дуусах огнооноос (сунгасан бол сунгасан огнооноос) хойш ${C.handoverDelayDays.high} ба түүнээс олон хоног (өндөр) эсвэл ${C.handoverDelayDays.medium}-${C.handoverDelayDays.high} хоног (дунд) өнгөрсөн, хүлээлгэн өгсөн огноо бүртгэгдээгүй, хүлээлцсэн актыг хайсан боловч олдоогүй («Хайсан, олдоогүй»). Үндсэн индексийн Ү14.`,
    notComputable: "Гэрээ байхгүй, дуусах огноо байхгүй, эсвэл хугацаа өнгөрсөн ч хүлээлцсэн актыг хайгаагүй үед. Актыг хайгаагүйг эрсдэл гэж оноохгүй.",
    indicator: null,
    noIndicator: NOT_IN_CARDINAL,
  },
];
