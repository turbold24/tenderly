/**
 * Data coverage: how much of what the pages and signals need is actually
 * recorded. Pure counting over the rows of queries.ts (REJECTED rows already
 * left out). A count is "rows that have the fact" out of "rows that could
 * have it"; a blank is never read as a negative finding.
 */
import { RULES } from "@/lib/signals/rules";
import type { CoverageRows } from "./queries";

export type CoverageItem = { label: string; have: number; of: number };
export type CoverageGroup = { id: string; title: string; unit: string; note: string | null; items: CoverageItem[] };
export type SignalCoverage = { ruleId: string; fired: number; notFired: number; notComputable: number; total: number };

const count = <T>(rows: T[], test: (row: T) => boolean) => rows.filter(test).length;

export function computeCoverage(rows: CoverageRows): { groups: CoverageGroup[]; signals: SignalCoverage[] } {
  const { projects, tenders, contracts, bids } = rows;
  const withTender = new Set(tenders.map((t) => t.projectId));
  const withVerifiedTender = new Set(tenders.filter((t) => t.verificationStatus === "VERIFIED").map((t) => t.projectId));
  const withContract = new Set(contracts.map((c) => c.projectId));
  const withVerifiedContract = new Set(contracts.filter((c) => c.verificationStatus === "VERIFIED").map((c) => c.projectId));

  const groups: CoverageGroup[] = [
    {
      id: "steps",
      title: "Мөнгөний мөрийн шат",
      unit: "төсөл",
      note: "Төсөл бүрд тухайн шатны мэдээлэл бүртгэгдсэн эсэх.",
      items: [
        { label: "Төсвийн мөртэй", have: count(projects, (p) => p.budgetLines.length > 0), of: projects.length },
        { label: "Тендер холбогдсон", have: count(projects, (p) => withTender.has(p.id)), of: projects.length },
        { label: "Баталгаажсан тендертэй", have: count(projects, (p) => withVerifiedTender.has(p.id)), of: projects.length },
        { label: "Гэрээтэй", have: count(projects, (p) => withContract.has(p.id)), of: projects.length },
        { label: "Баталгаажсан гэрээтэй", have: count(projects, (p) => withVerifiedContract.has(p.id)), of: projects.length },
        { label: "Санхүүжилтийн гүйцэтгэлийн тайлантай", have: count(projects, (p) => p.progressReports.length > 0), of: projects.length },
      ],
    },
    {
      id: "search",
      title: "Хайсан боловч олдоогүй, эсвэл хайгаагүй",
      unit: "төсөл",
      note: "«Хайгаад олдоогүй» нь өгөгдлийн тэмдэглэл бөгөөд зөрчлийн нотолгоо биш. «Хайгаагүй» төслийг хараахан шалгаагүй.",
      items: [
        { label: "Тендер: хайгаад олдоогүй", have: count(projects, (p) => p.tenderSearchStatus === "SEARCHED_NOT_FOUND"), of: projects.length },
        { label: "Тендер: хайгаагүй", have: count(projects, (p) => p.tenderSearchStatus === "NOT_SEARCHED"), of: projects.length },
        { label: "Гэрээ: хайгаад олдоогүй", have: count(projects, (p) => p.contractSearchStatus === "SEARCHED_NOT_FOUND"), of: projects.length },
        { label: "Гэрээ: хайгаагүй", have: count(projects, (p) => p.contractSearchStatus === "NOT_SEARCHED"), of: projects.length },
        { label: "Санхүүжилт: хайгаад олдоогүй", have: count(projects, (p) => p.progressSearchStatus === "SEARCHED_NOT_FOUND"), of: projects.length },
        { label: "Санхүүжилт: хайгаагүй", have: count(projects, (p) => p.progressSearchStatus === "NOT_SEARCHED"), of: projects.length },
      ],
    },
    {
      id: "tenders",
      title: "Тендерийн талбар",
      unit: "тендер",
      note: "Дохио тооцоход шаардагдах талбарууд.",
      items: [
        { label: "Зарласан огноотой", have: count(tenders, (t) => t.publishedAt !== null), of: tenders.length },
        { label: "Нээсэн огноотой", have: count(tenders, (t) => t.openedAt !== null), of: tenders.length },
        { label: "Төсөвт өртөгтэй", have: count(tenders, (t) => t.budgetAmountMnt !== null), of: tenders.length },
        { label: "Үнийн санал бүртгэгдсэн", have: count(tenders, (t) => t._count.bids > 0), of: tenders.length },
        { label: "Саналын жагсаалт бүрэн гэж тэмдэглэсэн", have: count(tenders, (t) => t.bidListStatus === "COMPLETE"), of: tenders.length },
        { label: "Баталгаажсан", have: count(tenders, (t) => t.verificationStatus === "VERIFIED"), of: tenders.length },
      ],
    },
    {
      id: "contracts",
      title: "Гэрээний талбар",
      unit: "гэрээ",
      note: null,
      items: [
        { label: "Тендертэй холбогдсон", have: count(contracts, (c) => c.tenderId !== null), of: contracts.length },
        { label: "Гүйцэтгэгчийн регистртэй", have: count(contracts, (c) => !!c.supplierRegister), of: contracts.length },
        { label: "Байгуулсан огноотой", have: count(contracts, (c) => c.signedAt !== null), of: contracts.length },
        { label: "Эхлэх огноотой", have: count(contracts, (c) => c.startDate !== null), of: contracts.length },
        { label: "Дуусах огноотой", have: count(contracts, (c) => c.endDate !== null), of: contracts.length },
        { label: "Хүлээлгэн өгсөн огноотой", have: count(contracts, (c) => c.handedOverAt !== null), of: contracts.length },
        { label: "Баталгаажсан", have: count(contracts, (c) => c.verificationStatus === "VERIFIED"), of: contracts.length },
      ],
    },
    {
      id: "bids",
      title: "Үнийн саналын талбар",
      unit: "санал",
      note: null,
      items: [
        { label: "Үнэтэй", have: count(bids, (b) => b.priceMnt !== null), of: bids.length },
        { label: "Оролцогчийн регистртэй", have: count(bids, (b) => !!b.supplierRegister), of: bids.length },
        { label: "Үнэлгээний дүн тодорхой", have: count(bids, (b) => b.evaluationStatus !== "UNKNOWN"), of: bids.length },
      ],
    },
  ];

  const signals = RULES.map((rule): SignalCoverage => {
    const of = (status: string) => rows.signals.find((s) => s.ruleId === rule.id && s.status === status)?.count ?? 0;
    const fired = of("FIRED");
    const notFired = of("NOT_FIRED");
    const notComputable = of("NOT_COMPUTABLE");
    return { ruleId: rule.id, fired, notFired, notComputable, total: fired + notFired + notComputable };
  });

  return { groups, signals };
}

/** A whole-number percentage, rounded down; null when there is nothing to count. */
export function coveragePercent(item: { have: number; of: number }): number | null {
  return item.of > 0 ? Math.floor((item.have * 100) / item.of) : null;
}
