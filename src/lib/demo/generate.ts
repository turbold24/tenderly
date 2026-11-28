/**
 * Invented rows for one district or aimag, for the demo site only (README, "Demo
 * data"). Everything here is made up: the projects, the amounts, the
 * companies. Nothing is copied from a real record, company names carry the
 * word "Демо", and every source document says it is fictional.
 *
 * The output is deterministic: the same district always gives the same rows,
 * with the same IDs, so re-importing it adds nothing to the "what's new"
 * list. Nothing reads the clock; every date is inside fiscal year 2026.
 *
 * Rows are cell text keyed by column name, exactly as the importer reads a
 * sheet tab, and must pass the same validation (src/lib/import/).
 */
import { type Unit, unitGenitive, unitLabel } from "@/lib/districts";
import type { TableName } from "@/lib/import/tables";

export type DemoRow = Record<string, string>;
export type DemoRows = Record<TableName, DemoRow[]>;

/** Marks a generated project ID ("SBD-2026-D001") and every generated source ("DEMO-…"). */
export const DEMO_PROJECT_MARK = "D";
export const DEMO_ID_PREFIX = "DEMO-";
/** A reserved name that never resolves: a generated source must not open a real page. */
export const DEMO_SOURCE_HOST = "demo.tenderly.invalid";
/** In every generated company name, so none can be taken for a real company. */
export const DEMO_COMPANY_WORD = "Демо";

const NOTE = "Үзүүлэнгийн зохиомол мөр; бодит баримт биш.";
const FISCAL_YEAR = 2026;
const RETRIEVED_AT = "2026-11-20";

// ------------------------------------------------------------------- random

/** A small seeded generator (mulberry32) so the rows never depend on Math.random. */
function seeded(seed: string): () => number {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.codePointAt(0)!, 16777619);
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Rng = {
  int: (min: number, max: number) => number;
  pick: <T>(items: readonly T[]) => T;
  chance: (p: number) => boolean;
  sample: <T>(items: readonly T[], n: number) => T[];
};

function rng(seed: string): Rng {
  const next = seeded(seed);
  const int = (min: number, max: number) => min + Math.floor(next() * (max - min + 1));
  return {
    int,
    pick: (items) => items[int(0, items.length - 1)]!,
    chance: (p) => next() < p,
    sample: (items, n) => {
      const pool = [...items];
      const out = [];
      while (out.length < n && pool.length > 0) out.push(pool.splice(int(0, pool.length - 1), 1)[0]!);
      return out;
    },
  };
}

// -------------------------------------------------------------------- dates

const DAY = 86_400_000;
const iso = (d: Date) => d.toISOString().slice(0, 10);
const date = (text: string) => new Date(`${text}T00:00:00Z`);
const addDays = (text: string, days: number) => iso(new Date(date(text).getTime() + days * DAY));

// -------------------------------------------------------------------- names

/** "11 дүгээр", "30 дугаар": the ordinal ending follows the number's last word. */
function khorooOrdinal(n: number): string {
  const front = n === 40 || [1, 4, 9].includes(n % 10);
  return `${n} ${front ? "дүгээр" : "дугаар"}`;
}

type Work = { name: (place: string, r: Rng) => string; category: string; min: number; max: number };

/** Millions of MNT. Each name carries a word src/lib/project-category.ts reads. */
const WORKS: readonly Work[] = [
  { name: (p, r) => `${p}, ${(r.int(3, 28) / 10).toFixed(1)} км авто замын ажил`, category: "Ажил", min: 400, max: 4200 },
  { name: (p) => `Явган замын ажил (Улаанбаатар хот, ${p})`, category: "Ажил", min: 90, max: 700 },
  { name: (p) => `Гэрэлтүүлгийн ажил (Улаанбаатар хот, ${p})`, category: "Ажил", min: 80, max: 600 },
  { name: (p) => `Ус зайлуулах шугам сүлжээний ажил (Улаанбаатар хот, ${p})`, category: "Ажил", min: 200, max: 1800 },
  { name: (p) => `Камержуулалтын ажил (Улаанбаатар хот, ${p})`, category: "Ажил", min: 60, max: 450 },
  { name: (p) => `Тохижилтын ажил (Улаанбаатар хот, ${p})`, category: "Ажил", min: 70, max: 900 },
  { name: (p) => `Ногоон байгууламжийн ажил (Улаанбаатар хот, ${p})`, category: "Ажил", min: 50, max: 400 },
  { name: (p, r) => `${r.int(12, 260)} дугаар цэцэрлэгийн барилгын засварын ажил (Улаанбаатар хот, ${p})`, category: "Ажил", min: 120, max: 1500 },
  { name: (p, r) => `${r.int(3, 140)} дугаар сургуулийн өргөтгөлийн барилгын ажил (Улаанбаатар хот, ${p})`, category: "Ажил", min: 900, max: 4500 },
  { name: (p) => `Нийтийн орон сууцны дээвэр засварын ажил (Улаанбаатар хот, ${p})`, category: "Ажил", min: 80, max: 520 },
  { name: (p) => `Өрхийн эрүүл мэндийн төвд тоног төхөөрөмж худалдан авах (Улаанбаатар хот, ${p})`, category: "Бараа", min: 40, max: 380 },
  { name: (p) => `Хорооны цогцолбор барилгын зураг төсөл боловсруулах (Улаанбаатар хот, ${p})`, category: "Зөвлөх үйлчилгээ", min: 30, max: 220 },
  { name: (p) => `Хүүхдийн тоглоомын талбай байгуулах (Улаанбаатар хот, ${p})`, category: "Ажил", min: 45, max: 300 },
];

const COMPANY_WORDS = [
  "Зам", "Барилга", "Хангай", "Тохижилт", "Гэрэл", "Сүлжээ", "Алтай", "Констракшн", "Инженеринг", "Төсөл",
  "Угсралт", "Хийц", "Трейд", "Сервис", "Групп", "Түшиг", "Өргөө", "Гүүр", "Эрчим", "Хөгжил",
] as const;

type Company = { name: string; register: string };

/**
 * Fake companies. Registers run from 9000001 up: seven digits, as the importer
 * requires, in a range the organizer's real invitations do not use (a test
 * checks that against data/organizer/participation.json).
 */
function companies(count: number, offset: number, r: Rng): Company[] {
  const seen = new Set<string>();
  const out: Company[] = [];
  while (out.length < count) {
    const name = `${DEMO_COMPANY_WORD} ${r.pick(COMPANY_WORDS)} ${r.pick(COMPANY_WORDS)} ХХК`;
    if (seen.has(name)) continue;
    seen.add(name);
    out.push({ name, register: String(9_000_001 + offset + out.length) });
  }
  return out;
}

/** Companies that bid in every district, so the supplier pages and the network join up. */
const CITY_COMPANIES = companies(10, 0, rng("demo:city-companies")).map((c) => ({
  ...c,
  name: c.name.replace(`${DEMO_COMPANY_WORD} `, `${DEMO_COMPANY_WORD} Нийслэл `),
}));

// --------------------------------------------------------------------- rows

const mnt = (millions: number) => String(Math.round(millions * 10) * 100_000);

/**
 * A few soums of each aimag, the centre's first, for the place in a project's
 * name ("Архангай аймаг, Тариат сум"). Real soum names; the projects set in
 * them are invented like everything else here.
 */
export const DEMO_SOUMS: Record<string, readonly string[]> = {
  BOL: ["Өлгий", "Алтай", "Баяннуур", "Дэлүүн", "Цэнгэл", "Улаанхус"],
  UVS: ["Улаангом", "Тэс", "Наранбулаг", "Өмнөговь", "Зүүнговь", "Малчин"],
  ZAV: ["Улиастай", "Тосонцэнгэл", "Тэлмэн", "Их-Уул", "Отгон", "Алдархаан"],
  KHO: ["Жаргалант", "Булган", "Мянгад", "Манхан", "Зэрэг", "Дарви"],
  GAL: ["Есөнбулаг", "Тайшир", "Бигэр", "Дэлгэр", "Халиун", "Цээл"],
  BKH: ["Баянхонгор", "Баянлиг", "Жинст", "Галуут", "Бууцагаан", "Өлзийт"],
  ARK: ["Эрдэнэбулган", "Тариат", "Өгийнуур", "Хашаат", "Цэнхэр", "Их-Тамир"],
  KHV: ["Мөрөн", "Хатгал", "Тариалан", "Ханх", "Жаргалант", "Цагаан-Уул"],
  BUL: ["Булган", "Хутаг-Өндөр", "Сэлэнгэ", "Орхон", "Дашинчилэн", "Бүрэгхангай"],
  OVR: ["Арвайхээр", "Хархорин", "Хужирт", "Баян-Өндөр", "Уянга", "Бат-Өлзий"],
  TOV: ["Зуунмод", "Батсүмбэр", "Борнуур", "Жаргалант", "Эрдэнэ", "Лүн"],
  SEL: ["Сүхбаатар", "Мандал", "Шаамар", "Ерөө", "Сайхан", "Алтанбулаг"],
  DAR: ["Дархан", "Орхон", "Хонгор"],
  ORK: ["Баян-Өндөр", "Жаргалант"],
  DUN: ["Сайнцагаан", "Эрдэнэдалай", "Дэлгэрцогт", "Гурвансайхан", "Луус", "Адаацаг"],
  GSU: ["Сүмбэр", "Баянтал", "Шивээговь"],
  DOG: ["Сайншанд", "Замын-Үүд", "Айраг", "Даланжаргалан", "Эрдэнэ", "Хатанбулаг"],
  OMN: ["Даланзадгад", "Ханбогд", "Цогтцэций", "Гурвантэс", "Булган", "Номгон"],
  KHE: ["Хэрлэн", "Бор-Өндөр", "Батноров", "Дадал", "Жаргалтхаан", "Биндэр"],
  DOR: ["Хэрлэн", "Баянтүмэн", "Халхгол", "Дашбалбар", "Матад", "Чойбалсан"],
  SUK: ["Баруун-Урт", "Эрдэнэцагаан", "Дарьганга", "Асгат", "Сүхбаатар", "Онгон"],
};

/**
 * How many projects a unit gets. A district: about 2.5 per khoroo, never
 * fewer than 8. An aimag: 12 to 20, fixed by its code.
 */
export function demoProjectCount(unit: Unit): number {
  if (unit.kind === "aimag") return 12 + ([...unit.code].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % 9);
  return Math.max(8, Math.round(unit.khorooCount * 2.5));
}

/** All generated rows for one district or aimag. `index` only spaces out the fake register numbers. */
export function generateDistrict(district: Unit, index: number): DemoRows {
  const aimag = district.kind === "aimag";
  const soums = DEMO_SOUMS[district.code] ?? [];
  const r = rng(`demo:${district.code}`);
  const code = district.code;
  const rows: DemoRows = {
    admin_units: [], source_documents: [], projects: [], budget_lines: [], tenders: [],
    bids: [], contracts: [], progress_reports: [], complaints: [], blacklist: [],
  };

  const source = (id: string, docType: string, title: string, publishedAt: string) => {
    rows.source_documents.push({
      source_document_id: id,
      url: `https://${DEMO_SOURCE_HOST}/${id.toLowerCase()}`,
      archive_url: "",
      publisher: "Tenderly үзүүлэн",
      title: `${title} (үзүүлэнгийн зохиомол баримт)`,
      doc_type: docType,
      // A document cannot have been read before it was published.
      published_at: publishedAt > RETRIEVED_AT ? RETRIEVED_AT : publishedAt,
      retrieved_at: RETRIEVED_AT,
      source_note: NOTE,
    });
    return id;
  };

  const count = demoProjectCount(district);
  // Enough local companies that most of them win once: one supplier taking
  // contract after contract is something the site flags, so it has to be the
  // exception here, as it is in real data.
  const local = companies(Math.max(16, Math.ceil(count * 0.7)), 1000 + index * 200, r);
  const pool = [...local, ...CITY_COMPANIES];
  const winners = r.sample(local, local.length);
  let lastWinner: Company | null = null;
  const entity = aimag ? `${district.name} аймгийн Орон нутгийн өмчийн газар` : `${district.name} дүүргийн худалдан авах ажиллагааны алба`;
  const tenderPrefix = aimag ? `${district.short}ОНӨГ` : `${district.short}ХААА`;
  const budgetDoc = source(`${DEMO_ID_PREFIX}${code}-BUDGET`, "BUDGET_RESOLUTION", `${unitGenitive(district)} ${FISCAL_YEAR} оны төсөв`, "2025-12-19");
  const reportDoc = source(`${DEMO_ID_PREFIX}${code}-REPORT`, "PROGRESS_REPORT", `${unitGenitive(district)} хөрөнгө оруулалтын гүйцэтгэлийн тайлан`, "2026-11-06");
  // A work's name as it would be written here: no capital in an aimag's, and a soum's complex, not a khoroo's.
  const nameOf = (work: Work, place: string, pid: string) => {
    const name = work.name(place, rng(pid));
    return aimag ? name.replace("Улаанбаатар хот, ", "").replace("Хорооны", "Сумын") : name;
  };

  // One company per district sits on the blacklist, and still wins now and then.
  const barred = local[0]!;
  rows.blacklist.push({
    supplier_register: barred.register,
    supplier_name: barred.name,
    starts_at: "2026-02-10",
    ends_at: "2027-02-10",
    reason: "Гэрээний үүргээ биелүүлээгүй.",
    source_document_id: source(`${DEMO_ID_PREFIX}${code}-BLACKLIST`, "OTHER", "Тендерт оролцох эрхээ хязгаарлуулсан этгээдийн жагсаалт", "2026-02-10"),
    source_page: "",
    notes: NOTE,
  });

  for (let n = 1; n <= count; n++) {
    const pid = `${code}-${FISCAL_YEAR}-${DEMO_PROJECT_MARK}${String(n).padStart(3, "0")}`;
    const src = (suffix: string) => `${DEMO_ID_PREFIX}${pid}-${suffix}`;
    // Walk the khoroos (an aimag's listed soums) in turn so every one of them has a project.
    const place = aimag
      ? `${unitLabel(district)}, ${soums[(n - 1) % soums.length]} сум`
      : `${unitLabel(district)}, ${khorooOrdinal(((n - 1) % district.khorooCount) + 1)} хороо`;
    const work = r.pick(WORKS);
    const cost = r.int(work.min, work.max);
    const yearShare = r.chance(0.6) ? cost : Math.round(cost * (r.int(35, 80) / 100));

    // What the record holds: 0 budget only, 1 open tender, 2 cancelled, 3 contract.
    const roll = r.int(1, 100);
    const stage = roll <= 14 ? 0 : roll <= 28 ? 1 : roll <= 38 ? 2 : 3;

    for (const [scope, amount, column] of [
      ["TOTAL_COST", cost, "Төсөвт өртөг"],
      ["YEAR_ALLOCATION", yearShare, `${FISCAL_YEAR} онд санхүүжих дүн`],
    ] as const) {
      rows.budget_lines.push({
        project_id: pid,
        kind: "APPROVED",
        amount_scope: scope,
        budget_level: aimag ? r.pick(["AIMAG", "AIMAG", "AIMAG", "SOUM", "STATE"]) : r.chance(0.8) ? "DISTRICT" : "CAPITAL",
        amount: mnt(amount),
        amount_unit: "MNT",
        original_amount_text: `"${column}" багана`,
        resolution_no: String(40 + index),
        decided_at: "2025-12-18",
        source_document_id: budgetDoc,
        source_page: `2-р хавсралт, ${n} дугаар мөр`,
        verification_status: r.chance(0.5) ? "VERIFIED" : "UNVERIFIED",
        notes: NOTE,
      });
    }

    let hasContract = false;
    let hasProgress = false;

    if (stage >= 1) {
      // A cancelled first round, re-announced once for most of them.
      const rounds = stage === 2 ? (r.chance(0.6) ? 2 : 1) : stage === 3 && r.chance(0.12) ? 2 : 1;
      let published = `2026-0${r.int(1, 4)}-${String(r.int(3, 26)).padStart(2, "0")}`;
      // An open tender is a recent one.
      if (stage === 1) published = `2026-1${r.chance(0.9) ? 0 : 1}-${String(r.int(3, 18)).padStart(2, "0")}`;
      let previous = "";

      for (let round = 1; round <= rounds; round++) {
        const tid = `${pid}-T${round}`;
        const last = round === rounds;
        const status = !last ? "CANCELLED" : stage === 1 ? "OPEN" : stage === 2 ? (rounds === 2 ? "OPEN" : "CANCELLED") : "AWARDED";
        // Most rows keep the law's periods; a few do not, so the pages have
        // something to flag without flagging everything.
        const open = r.chance(0.95);
        const window = open ? (r.chance(0.06) ? r.int(9, 14) : r.int(23, 31)) : r.chance(0.1) ? 3 : r.int(8, 12);
        const opened = addDays(published, window);
        const closed = status !== "OPEN" || date(opened) < date(RETRIEVED_AT);
        const verified = r.chance(0.7);
        const byCode = r.chance(0.55);
        const slow = r.chance(0.1);
        const awarded = status === "AWARDED" ? addDays(opened, slow ? r.int(26, 45) : r.int(5, 16)) : "";
        const noticeFound = awarded !== "" && r.chance(0.9);
        const notice = noticeFound ? addDays(awarded, r.chance(0.06) ? r.int(9, 14) : r.int(0, 3)) : "";
        const amended = r.chance(0.1) ? addDays(published, r.chance(0.25) ? Math.max(1, window - r.int(2, 4)) : Math.min(window - 1, r.int(2, 5))) : "";

        let bidders: Company[] = [];
        if (status === "AWARDED") {
          // A fresh local company wins, now and then a repeat or a citywide one.
          const first: Company =
            r.chance(0.03) ? barred : lastWinner && r.chance(0.07) ? lastWinner : r.chance(0.1) ? r.pick(CITY_COMPANIES) : (winners.pop() ?? r.pick(local));
          lastWinner = first;
          const others = r.sample(pool.filter((c) => c !== first), r.pick([0, 1, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4]));
          bidders = [first, ...others];
        } else if (status === "CANCELLED" && r.chance(0.25)) {
          bidders = r.sample(pool, r.int(1, 2));
        }
        const complete = bidders.length > 0 && r.chance(0.7);
        const complained = status === "AWARDED" && r.chance(0.05);
        const tenderDoc = source(src(`TN${round}`), "TENDER_NOTICE", `Тендерийн урилга: ${nameOf(work, place, pid)}`, published);

        rows.tenders.push({
          project_id: pid,
          tender_id: tid,
          tender_code: `${tenderPrefix}/${FISCAL_YEAR}0101${String(n).padStart(3, "0")}`,
          invitation_id: String(1_770_000_000_000 + index * 1_000_000 + n * 100 + round),
          procuring_entity: entity,
          method: open ? "Нээлттэй тендер шалгаруулалтын арга" : "Харьцуулалтын арга",
          budget_amount: mnt(cost),
          budget_amount_unit: "MNT",
          published_at: published,
          bid_deadline_at: `${opened} 10:00`,
          opened_at: closed ? opened : "",
          opened_time: closed ? "10:30" : "",
          awarded_at: awarded,
          award_notice_published_at: notice,
          category: work.category,
          status,
          match_method: byCode ? "CODE" : "NAME",
          verification_status: verified ? "VERIFIED" : "UNVERIFIED",
          verified_at: verified ? RETRIEVED_AT : "",
          link_note: byCode ? "" : "Нэр төсвийн хавсралттай үг үсгээр таарсан.",
          complaint_search_status: complained ? "FOUND" : r.chance(0.6) ? "SEARCHED_NOT_FOUND" : "NOT_SEARCHED",
          deadline_extension_count: r.chance(0.1) ? "1" : r.chance(0.03) ? String(r.int(2, 3)) : "0",
          documents_amended_at: amended,
          evaluation_extended: status === "AWARDED" ? (slow && r.chance(0.6) ? "TRUE" : "FALSE") : "",
          award_notice_search_status: noticeFound ? "FOUND" : awarded !== "" ? "SEARCHED_NOT_FOUND" : "NOT_SEARCHED",
          retender_of: previous,
          cancellation_reason_search_status: status === "CANCELLED" ? r.pick(["FOUND", "FOUND", "FOUND", "SEARCHED_NOT_FOUND", "NOT_SEARCHED"]) : "NOT_SEARCHED",
          bid_list_status: complete ? "COMPLETE" : bidders.length > 0 ? "PARTIAL" : "UNKNOWN",
          reported_bidder_count: complete ? String(bidders.length) : bidders.length > 0 ? String(bidders.length + r.int(1, 3)) : "",
          source_document_id: tenderDoc,
          notes: NOTE,
        });

        let winner: { company: Company; price: number } | null = null;
        if (bidders.length > 0) {
          const resultDoc = source(src(`TR${round}`), "TENDER_RESULT", `Тендерийн үр дүн: ${tid}`, awarded || opened);
          // The winner is the cheapest valid bid, well under the budget, unless a roll says otherwise.
          const winning = (cost * (r.chance(0.08) ? r.int(95, 99) : r.int(78, 93))) / 100;
          const tight = r.chance(0.04);
          bidders.forEach((company, i) => {
            const wins = status === "AWARDED" && i === 0;
            const eliminated = !wins && r.chance(status === "CANCELLED" ? 0.8 : 0.2);
            const above = tight ? r.int(1005, 1025) / 1000 : r.int(106, 135) / 100;
            const price = wins ? winning : !eliminated && r.chance(0.08) ? winning * (r.int(88, 94) / 100) : winning * above;
            if (wins) winner = { company, price };
            rows.bids.push({
              tender_id: tid,
              supplier_register: company.register,
              register_source_document_id: "",
              supplier_name: company.name,
              price: mnt(price),
              price_unit: "MNT",
              evaluation_status: wins ? "VALID" : eliminated ? "ELIMINATED" : "VALID",
              is_winner: wins ? "TRUE" : "FALSE",
              comment: wins ? "Хамгийн сайн үнэлэгдсэн." : eliminated ? "Шалгуур үзүүлэлтийг хангаагүй." : "",
              source_document_id: resultDoc,
              notes: NOTE,
            });
          });
        }

        if (complained) {
          const filed = addDays(awarded, r.int(2, 6));
          const resolved = r.chance(0.8);
          rows.complaints.push({
            tender_id: tid,
            filed_at: filed,
            resolved_at: resolved ? addDays(filed, r.int(7, 21)) : "",
            outcome: resolved ? r.pick(["UPHELD", "DISMISSED", "DISMISSED", "WITHDRAWN"]) : "UNKNOWN",
            source_document_id: source(src(`CP${round}`), "OTHER", `Гомдлын шийдвэр: ${tid}`, filed),
            source_page: "",
            notes: NOTE,
          });
        }

        // `winner` is assigned inside a callback, which the compiler cannot follow.
        const won = winner as { company: Company; price: number } | null;
        if (won && r.chance(0.9)) {
          hasContract = true;
          // The law leaves six working days between the award notice and the contract.
          const signed = addDays(notice || awarded, r.chance(0.06) ? r.int(2, 5) : r.int(10, 22));
          const end = addDays(signed, r.pick([60, 90, 120, 150, 180]));
          const extended = r.chance(0.22);
          const extendedEnd = extended ? addDays(end, r.pick([30, 45, 60, 90])) : "";
          const due = extendedEnd || end;
          const done = date(due) < date("2026-11-10") && r.chance(0.9);
          const young = r.chance(0.04);
          rows.contracts.push({
            project_id: pid,
            tender_id: tid,
            supplier_register: won.company.register,
            register_source_document_id: "",
            supplier_name: won.company.name,
            contract_amount: mnt(won.price),
            contract_amount_unit: "MNT",
            signed_at: signed,
            start_date: addDays(signed, r.int(0, 7)),
            end_date: end,
            extended_end_date: extendedEnd,
            extension_count: extended ? (r.chance(0.15) ? String(r.int(2, 3)) : "1") : "0",
            supplier_changed: "FALSE",
            supplier_founded_at: young ? addDays(signed, -r.int(40, 200)) : r.chance(0.5) ? `20${r.int(10, 22)}-0${r.int(1, 9)}-15` : "",
            amendment_source_document_id: extended ? source(src("AM"), "CONTRACT", `Гэрээний нэмэлт өөрчлөлт: ${pid}`, addDays(end, -r.int(3, 20))) : "",
            amendment_source_page: "",
            handed_over_at: done ? addDays(due, r.int(-10, 8)) : "",
            handover_source_document_id: done ? source(src("HO"), "OTHER", `Ашиглалтад хүлээн авсан акт: ${pid}`, addDays(due, 26)) : "",
            handover_source_page: "",
            source_document_id: source(src("CT"), "CONTRACT", `Гэрээ: ${pid}`, signed),
            source_page: "",
            verification_status: r.chance(0.5) ? "VERIFIED" : "UNVERIFIED",
            notes: NOTE,
          });

          if (r.chance(0.8)) {
            hasProgress = true;
            // Paid out of this year's money, and not more than the contract is worth.
            const budget = Math.min(yearShare, won.price) * (r.chance(0.04) ? 1.08 : 1);
            let percent = 0;
            for (const day of ["2026-06-30", "2026-08-31", "2026-10-31"]) {
              if (date(day) <= date(signed)) continue;
              percent = done && day === "2026-10-31" ? 100 : Math.min(100, percent + r.int(15, 45));
              rows.progress_reports.push({
                project_id: pid,
                report_date: day,
                percent: String(percent),
                paid_amount: mnt((budget * percent) / 100),
                paid_amount_unit: "MNT",
                year_budget_amount: mnt(Math.max(budget, yearShare)),
                year_budget_amount_unit: "MNT",
                note: "Санхүүжилтийн гүйцэтгэл (биет явц биш).",
                source_document_id: reportDoc,
                source_page: `№ ${n} мөр`,
                verification_status: r.chance(0.5) ? "VERIFIED" : "UNVERIFIED",
                notes: NOTE,
              });
            }
            hasProgress = rows.progress_reports.some((p) => p.project_id === pid);
          }
        }

        previous = tid;
        published = addDays(opened, r.int(10, 35));
      }
    }

    const searched = (found: boolean) => (found ? "FOUND" : r.chance(0.6) ? "SEARCHED_NOT_FOUND" : "NOT_SEARCHED");
    rows.projects.push({
      project_id: pid,
      project_name: nameOf(work, place, pid),
      admin_unit_code: "",
      district_code: code,
      fiscal_year: String(FISCAL_YEAR),
      latitude: "",
      longitude: "",
      location_note: `${place} (нэрээс; координат тодорхойлоогүй)`,
      tender_search_status: searched(stage >= 1),
      contract_search_status: searched(hasContract),
      progress_search_status: searched(hasProgress),
      source_document_id: budgetDoc,
      notes: NOTE,
    });
  }

  return rows;
}
