import { describe, expect, it } from "vitest";
import { computeCoverage, coveragePercent } from "@/lib/data/coverage";
import type { CoverageRows } from "@/lib/data/queries";
import { RULES } from "@/lib/signals/rules";

const project = (id: string, over: Partial<CoverageRows["projects"][number]> = {}): CoverageRows["projects"][number] => ({
  id,
  tenderSearchStatus: "NOT_SEARCHED",
  contractSearchStatus: "NOT_SEARCHED",
  progressSearchStatus: "NOT_SEARCHED",
  budgetLines: [],
  progressReports: [],
  ...over,
});

const rows: CoverageRows = {
  projects: [
    project("P-1", { tenderSearchStatus: "FOUND", contractSearchStatus: "FOUND", budgetLines: [{ verificationStatus: "VERIFIED" }], progressReports: [{ verificationStatus: "UNVERIFIED" }] }),
    project("P-2", { tenderSearchStatus: "FOUND", contractSearchStatus: "SEARCHED_NOT_FOUND", budgetLines: [{ verificationStatus: "VERIFIED" }] }),
    project("P-3", { tenderSearchStatus: "SEARCHED_NOT_FOUND" }),
    project("P-4"),
  ],
  tenders: [
    { projectId: "P-1", publishedAt: new Date("2026-04-01"), openedAt: new Date("2026-05-01"), budgetAmountMnt: 100n, bidListStatus: "COMPLETE", verificationStatus: "VERIFIED", _count: { bids: 2 } },
    { projectId: "P-1", publishedAt: null, openedAt: null, budgetAmountMnt: null, bidListStatus: "UNKNOWN", verificationStatus: "UNVERIFIED", _count: { bids: 0 } },
    { projectId: "P-2", publishedAt: new Date("2026-04-01"), openedAt: null, budgetAmountMnt: 100n, bidListStatus: "PARTIAL", verificationStatus: "UNVERIFIED", _count: { bids: 1 } },
  ],
  contracts: [
    { projectId: "P-1", tenderId: "T-1", supplierRegister: null, signedAt: new Date("2026-06-01"), startDate: null, endDate: null, handedOverAt: null, verificationStatus: "UNVERIFIED" },
  ],
  bids: [
    { supplierRegister: null, priceMnt: 90n, evaluationStatus: "VALID" },
    { supplierRegister: "5012345", priceMnt: null, evaluationStatus: "UNKNOWN" },
    { supplierRegister: "", priceMnt: 95n, evaluationStatus: "ELIMINATED" },
  ],
  signals: [
    { ruleId: "tender-unverified", status: "FIRED", count: 2 },
    { ruleId: "tender-unverified", status: "NOT_FIRED", count: 1 },
    { ruleId: "tender-unverified", status: "NOT_COMPUTABLE", count: 1 },
  ],
};

const { groups, signals } = computeCoverage(rows);
const item = (group: string, label: string) => groups.find((g) => g.id === group)!.items.find((i) => i.label === label)!;

describe("data coverage", () => {
  it("counts each step of the money trail per project, a project with two tenders once", () => {
    expect(item("steps", "Төсвийн мөртэй")).toMatchObject({ have: 2, of: 4 });
    expect(item("steps", "Тендер холбогдсон")).toMatchObject({ have: 2, of: 4 });
    expect(item("steps", "Баталгаажсан тендертэй")).toMatchObject({ have: 1, of: 4 });
    expect(item("steps", "Гэрээтэй")).toMatchObject({ have: 1, of: 4 });
    expect(item("steps", "Баталгаажсан гэрээтэй")).toMatchObject({ have: 0, of: 4 });
    expect(item("steps", "Санхүүжилтийн гүйцэтгэлийн тайлантай")).toMatchObject({ have: 1, of: 4 });
  });

  it("keeps searched-not-found apart from not-searched", () => {
    expect(item("search", "Тендер: хайгаад олдоогүй").have).toBe(1);
    expect(item("search", "Тендер: хайгаагүй").have).toBe(1);
    expect(item("search", "Гэрээ: хайгаад олдоогүй").have).toBe(1);
    expect(item("search", "Гэрээ: хайгаагүй").have).toBe(2);
  });

  it("counts the fields the signals need on tenders, contracts and bids", () => {
    expect(item("tenders", "Зарласан огноотой")).toMatchObject({ have: 2, of: 3 });
    expect(item("tenders", "Нээсэн огноотой")).toMatchObject({ have: 1, of: 3 });
    expect(item("tenders", "Саналын жагсаалт бүрэн гэж тэмдэглэсэн")).toMatchObject({ have: 1, of: 3 });
    expect(item("tenders", "Үнийн санал бүртгэгдсэн")).toMatchObject({ have: 2, of: 3 });
    expect(item("contracts", "Тендертэй холбогдсон")).toMatchObject({ have: 1, of: 1 });
    expect(item("contracts", "Дуусах огноотой")).toMatchObject({ have: 0, of: 1 });
    expect(item("bids", "Үнэтэй")).toMatchObject({ have: 2, of: 3 });
    // An empty register cell is a missing register.
    expect(item("bids", "Оролцогчийн регистртэй")).toMatchObject({ have: 1, of: 3 });
    expect(item("bids", "Үнэлгээний дүн тодорхой")).toMatchObject({ have: 2, of: 3 });
  });

  it("lists every project rule with its three counts, zero when nothing is stored", () => {
    expect(signals.map((s) => s.ruleId)).toEqual(RULES.map((r) => r.id));
    expect(signals[0]).toEqual({ ruleId: "tender-unverified", fired: 2, notFired: 1, notComputable: 1, total: 4 });
    expect(signals[1]).toMatchObject({ fired: 0, notFired: 0, notComputable: 0, total: 0 });
  });

  it("rounds the percentage down and has none when there is nothing to count", () => {
    expect(coveragePercent({ have: 2, of: 3 })).toBe(66);
    expect(coveragePercent({ have: 3, of: 3 })).toBe(100);
    expect(coveragePercent({ have: 0, of: 0 })).toBeNull();
  });
});
