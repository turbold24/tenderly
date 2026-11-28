/**
 * The core risk index: the 14 indicators of the team's workbook ("Tenderly –
 * Авлигын эрсдэлийн индекс (CRI)", sheet `Үндсэн индекс (14)`), each with
 * the rules that score it. This is the list the published index counts
 * against; the workbook's full list of 55 (catalogue.ts) stays on /ersdel
 * as the detailed catalogue, and no longer enters the number.
 *
 * An indicator may rest on several rules where the workbook joins conditions
 * the site tests apart (Ү12 is three date checks). It then takes the worst
 * of them and counts once.
 *
 * Where a text below differs from the workbook's, the difference is one of
 * the review's corrections and is spelled out in `note`:
 *   Ү5  counts the bids that arrived, not the valid ones
 *   Ү1, Ү14  fire only where the missing record was looked for
 *   Ү4  has no middle band until the workbook says what it is in days
 *   Ү6  stops at 100%, so it never scores the same fact as Ү13
 *   Ү12 keeps the law's exception for a single bidder and a direct contract
 */
export type CoreStage = 1 | 2 | 3 | 4 | 5;

export const STAGE_NAMES: Record<CoreStage, string> = {
  1: "Хэрэгцээ тодорхойлох",
  2: "Баримт бичиг боловсруулах",
  3: "Сонгон шалгаруулалт, гэрээ",
  4: "Гэрээний хэрэгжилт",
  5: "Гүйцэтгэлийн үнэлгээ",
};

export type CoreRule = {
  id: string;
  /** The most this rule can score here; Ү12's standstill check is its 0.5 condition. */
  cap?: 0.5;
};

export type CoreIndicator = {
  /** The workbook's code, Ү1 to Ү14. */
  code: string;
  stage: CoreStage;
  /** The step of the money trail it reads, as the workbook writes it. */
  trail: string;
  title: string;
  weight: 2 | 3;
  critical: boolean;
  /** The score-1 condition, as the site computes it. */
  high: string;
  /** The score-0.5 condition, where there is one. */
  medium: string | null;
  /** When it is computed at all. */
  when: string;
  /** The codes of the full list it replaces. */
  replaces: string[];
  rules: CoreRule[];
  /** What it would take, where no rule scores it yet; null otherwise. */
  needs: string | null;
  /** Where the site departs from the workbook's wording, and why; null where it does not. */
  note: string | null;
};

export const CORE_INDICATORS: CoreIndicator[] = [
  {
    code: "Ү1", stage: 1, trail: "Төсөв → Тендер → Гэрээ",
    title: "Мөнгөний мөр тасарсан: дараагийн алхмыг хайсан ч олдоогүй",
    weight: 3, critical: false,
    high: "Төсөв батлагдаад 6+ сар тендер олдоогүй, эсвэл гэрээ байгуулах эрх олгоод 60+ хоног гэрээ олдоогүй",
    medium: "Ижил нөхцөл 3-6 сар, эсвэл 30-60 хоног",
    when: "Тухайн алхмыг хайсан, олдоогүй гэж тэмдэглэсэн үед. Хайгаагүй бол тооцохгүй.",
    replaces: ["G1.9"],
    rules: [{ id: "budget-without-tender" }, { id: "award-without-contract" }],
    needs: null,
    note: null,
  },
  {
    code: "Ү2", stage: 1, trail: "Төсөв",
    title: "Тендер хуваах шинж: нэг жил, ижил ангилал, ижил захиалагчийн олон жижиг мөр",
    weight: 3, critical: false,
    high: "3 ба түүнээс олон мөр, тус бүр нээлттэй тендерийн босгоос доош, нийлбэр нь босгоос дээш",
    medium: "2 мөр, нийлбэр нь босгоос дээш",
    when: "Бүх төсвийн мөрөнд",
    replaces: ["B1.1"],
    rules: [],
    needs: "Нээлттэй тендерийн босго үнэ, хүчин төгөлдөр болсон огноотой нь.",
    note: null,
  },
  {
    code: "Ү3", stage: 2, trail: "Тендер",
    title: "Хаалттай арга: шууд гэрээ, хязгаарлагдмал тендер",
    weight: 3, critical: false,
    high: "Шууд гэрээ эсвэл хязгаарлагдмал тендер",
    medium: "Харьцуулалтын арга",
    when: "Тендер олдсон, арга нь бүртгэгдсэн",
    replaces: ["B1.3"],
    rules: [{ id: "non-open-method" }],
    needs: null,
    note: null,
  },
  {
    code: "Ү4", stage: 2, trail: "Тендер",
    title: "Тендер хүлээн авах хугацаа хуулийн доод хязгаараас богино",
    weight: 2, critical: false,
    high: "Нээлттэй тендерийн арга 14-өөс, журам 20-оос, харьцуулалт 5-аас цөөн ажлын өдөр",
    medium: null,
    when: "Зарласан ба нээсэн огноо байгаа",
    replaces: ["A1.1", "A1.2"],
    rules: [{ id: "short-bidding-window" }],
    needs: null,
    note: "Хүснэгтийн 0.5 онооны нөхцөл («доод хязгаар + 1 ажлын өдөр») өдрөөр тодорхойлогдоогүй тул одоогоор хэрэглээгүй.",
  },
  {
    code: "Ү5", stage: 3, trail: "Тендер",
    title: "Нэг оролцогчтой тендер",
    weight: 3, critical: false,
    high: "1 санал ирсэн",
    medium: "2 санал ирсэн",
    when: "Оролцогчийн тоо мэдэгдэж байгаа",
    replaces: ["C1.1"],
    rules: [{ id: "single-bidder" }],
    needs: null,
    note: "Хүснэгтэд «хүчинтэй санал» гэж байгаа. Бүртгэгдсэн бүх тендерт шалгараагүй санал бүр хасагдсан гэж тэмдэглэгдсэн тул хүчинтэй санал үргэлж нэг гарч, төслүүдийг ялгахгүй. Иймээс ирсэн саналын тоогоор тооцов.",
  },
  {
    code: "Ү6", stage: 3, trail: "Тендер → Гэрээ",
    title: "Гэрээний дүн тендерийн төсөвт өртөгт хэт ойр",
    weight: 2, critical: false,
    high: "98-100%",
    medium: "95-98%",
    when: "Тендерийн төсөвт өртөг ба гэрээний дүн байгаа (гэрээгүй бол шалгарсан саналын үнэ)",
    replaces: ["E1.1"],
    rules: [{ id: "contract-near-tender-budget" }],
    needs: null,
    note: "100%-иас дээш бол Ү13 тооцно. Нэг баримтыг хоёр индикаторт давхар оноохгүй.",
  },
  {
    code: "Ү7", stage: 3, trail: "Тендер",
    title: "Хамгийн бага үнийн санал хасагдаж, илүү үнэтэй нь шалгарсан",
    weight: 2, critical: false,
    high: "Хамгийн бага хүчинтэй санал шалгараагүй",
    medium: "Хамгийн бага санал хасагдаж, илүү үнэтэй нь шалгарсан",
    when: "Үнэтэй 2 ба түүнээс олон санал",
    replaces: ["C1.3"],
    rules: [{ id: "winner-not-lowest-bid" }],
    needs: null,
    note: null,
  },
  {
    code: "Ү8", stage: 3, trail: "Тендер",
    title: "Үнийн саналууд хэт ойр",
    weight: 2, critical: false,
    high: "Хэлбэлзлийн коэффициент 1%-иас бага",
    medium: "1-2%",
    when: "Үнэтэй 2 ба түүнээс олон санал",
    replaces: ["D2.2"],
    rules: [{ id: "bid-prices-clustered" }],
    needs: null,
    note: null,
  },
  {
    code: "Ү9", stage: 3, trail: "Гэрээ",
    title: "Ялагч компани шинээр байгуулагдсан",
    weight: 2, critical: false,
    high: "Гэрээ байгуулахад 1 жил хүрээгүй",
    medium: "1-3 жил",
    when: "Регистрийн дугаар ба үүсгэн байгуулагдсан огноо байгаа",
    replaces: ["D3.1"],
    rules: [{ id: "young-supplier" }],
    needs: null,
    note: null,
  },
  {
    code: "Ү10", stage: 3, trail: "Гэрээ",
    title: "Нэг компани ижил ангилалд давтан шалгарсан",
    weight: 2, critical: false,
    high: "Тухайн ангилалд 3 ба түүнээс олон гэрээ, эсвэл ангиллын гэрээний дүнгийн 50%-иас дээш",
    medium: "2 гэрээ, эсвэл 30-50%",
    when: "Сайтад тухайн ангилал, оны 10 ба түүнээс олон гэрээ бүртгэгдсэн",
    replaces: ["D3.3", "D3.4"],
    rules: [{ id: "supplier-category-share" }, { id: "supplier-repeat-in-category" }],
    needs: null,
    note: null,
  },
  {
    code: "Ү11", stage: 3, trail: "Гэрээ",
    title: "Ялагч компани хар жагсаалтад байгаа",
    weight: 3, critical: true,
    high: "Гэрээний огноонд хар жагсаалтад байсан",
    medium: null,
    when: "Регистрийн дугаараар шалгасан",
    replaces: ["D1.1"],
    rules: [{ id: "supplier-blacklisted" }],
    needs: null,
    note: null,
  },
  {
    code: "Ү12", stage: 3, trail: "Тендер → Гэрээ → Санхүүжилт",
    title: "Огнооны боломжгүй дараалал",
    weight: 3, critical: true,
    high: "Гэрээ тендер нээхээс өмнө, эсвэл санхүүжилт гэрээнээс өмнө",
    medium: "Гэрээ шалгаруулалтын мэдэгдлээс хойш 6 ажлын өдөр хүрэхээс өмнө",
    when: "Огноонууд байгаа",
    replaces: ["A4.1", "A4.3"],
    rules: [
      { id: "contract-before-tender-opening" },
      { id: "funding-before-contract" },
      { id: "contract-soon-after-notice", cap: 0.5 },
    ],
    needs: null,
    note: "6 ажлын өдрийн хүлээх хугацаа нэг оролцогчтой тендер, шууд гэрээнд хамаарахгүй (30.2) тул тэдгээрт 0.5 оноохгүй.",
  },
  {
    code: "Ү13", stage: 4, trail: "Гэрээ → Санхүүжилт",
    title: "Дүн хэтэрсэн: гэрээ тендерийн өртгөөс, эсвэл санхүүжилт гэрээнээс их",
    weight: 2, critical: false,
    high: "Аль нэг нь хэтэрсэн",
    medium: null,
    when: "Гэрээний дүн, мөн тендерийн өртөг эсвэл санхүүжилтийн дүн байгаа",
    replaces: ["E1.2", "E1.3"],
    rules: [{ id: "contract-above-tender-budget" }, { id: "funding-above-contract" }],
    needs: null,
    note: null,
  },
  {
    code: "Ү14", stage: 5, trail: "Гэрээ → Хүлээлцэх",
    title: "Гэрээ дууссан ч хүлээлцсэн баримтгүй, эсвэл олон удаа сунгасан",
    weight: 2, critical: false,
    high: "Дуусах огнооноос 90+ хоног өнгөрсөн, хүлээлцсэн баримтыг хайсан ч олдоогүй, эсвэл 3 ба түүнээс олон сунгалт",
    medium: "30-90 хоног, эсвэл 2 сунгалт",
    when: "Гэрээний дуусах огноо байгаа, хүлээлцсэн баримтыг хайсан; эсвэл сунгалтын тоо бүртгэгдсэн",
    replaces: ["F1.2"],
    rules: [{ id: "handover-not-found" }, { id: "contract-extended-repeatedly" }],
    needs: null,
    note: "Хүлээлцсэн баримтыг хайгаагүй бол тооцохгүй: баримт цуглуулаагүйг эрсдэл гэж оноохгүй.",
  },
];

/** Every rule that scores a core indicator, with the indicator it scores. */
export const CORE_RULE_IDS: ReadonlySet<string> = new Set(CORE_INDICATORS.flatMap((i) => i.rules.map((r) => r.id)));

/** The sum of all 14 weights: the denominator of coverage when nothing is marked Х. */
export const CORE_WEIGHT = CORE_INDICATORS.reduce((sum, i) => sum + i.weight, 0);

export function coreIndicatorOfRule(ruleId: string): CoreIndicator | null {
  return CORE_INDICATORS.find((i) => i.rules.some((r) => r.id === ruleId)) ?? null;
}

/**
 * Why a rule could not decide, where the reason is that its step of the
 * trail does not exist for this project rather than that we lack the data.
 * The workbook writes these Х: they leave the coverage denominator.
 *
 * `single_bid` is always structural. `no_contract` and `no_tender` are only
 * when the record was looked for and not found, or (for a contract) every
 * tender was cancelled: an unsearched step is unknown, not absent.
 */
export function isNotApplicable(
  reason: string | null,
  project: { search: { tender: string; contract: string }; tenders: { status: string }[] },
): boolean {
  if (reason === "single_bid") return true;
  if (reason === "no_tender") return project.search.tender === "SEARCHED_NOT_FOUND";
  if (reason === "no_contract") {
    if (project.search.contract === "SEARCHED_NOT_FOUND") return true;
    return project.tenders.length > 0 && project.tenders.every((t) => t.status === "CANCELLED");
  }
  return false;
}
