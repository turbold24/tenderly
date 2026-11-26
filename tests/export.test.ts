import { describe, expect, it } from "vitest";
import { EXPORT_FORMAT, projectExport } from "@/lib/data/export";
import type { ProjectPageData, SourceDocumentData } from "@/lib/data/queries";
import { DISCLAIMER } from "@/lib/labels";

const doc = (id: string) =>
  ({ id, title: `Doc ${id}`, publisher: "Publisher", docType: "OTHER", url: `https://example.org/${id}`, archiveUrl: null, publishedAt: null, retrievedAt: new Date("2026-11-14") }) as SourceDocumentData;

const project = {
  id: "BZD-2026-001",
  slug: "bzd-2026-001",
  name: "Цэцэрлэгийн өргөтгөл",
  fiscalYear: 2026,
  districtCode: "BZD",
  adminUnit: { code: "BZD-01", name: "1-р хороо" },
  lat: null,
  lng: null,
  locationNote: null,
  sourceDocumentId: null,
  tenderSearchStatus: "FOUND",
  contractSearchStatus: "FOUND",
  progressSearchStatus: "NOT_SEARCHED",
  budgetLines: [
    { kind: "APPROVED", amountScope: "TOTAL_COST", budgetLevel: "DISTRICT", amountMnt: 4_246_070_930_000n, amountText: "4,246,070,930,000", resolutionNo: "59", decidedAt: new Date("2025-12-18"), verificationStatus: "VERIFIED", sourceDocumentId: "S-1", sourcePage: "4" },
  ],
  tenders: [
    {
      id: "T-1", tenderCode: "CODE/1", invitationId: null, procuringEntity: "ЗДТГ", method: null, budgetAmountMnt: 300_000_000n,
      publishedAt: new Date("2026-04-01"), openedAt: null, status: "AWARDED", matchMethod: "CODE", linkNote: null, bidListStatus: "COMPLETE",
      reportedBidderCount: 1, verificationStatus: "UNVERIFIED", sourceDocumentId: "S-2",
      bids: [{ supplierName: "Альфа ХХК", supplierRegister: null, priceMnt: 298_000_000n, evaluationStatus: "VALID", isWinner: true, comment: null, sourceDocumentId: "S-2" }],
    },
  ],
  contracts: [
    { tenderId: "T-1", supplierName: "Альфа ХХК", supplierRegister: null, amountMnt: 298_000_000n, signedAt: new Date("2026-06-01"), startDate: null, endDate: null, extendedEndDate: null, handedOverAt: null, verificationStatus: "UNVERIFIED", sourceDocumentId: "S-3", sourcePage: null, amendmentSourceDocumentId: null, handoverSourceDocumentId: null },
  ],
  progressReports: [{ reportDate: new Date("2026-10-31"), percent: 93.8, note: null, verificationStatus: "UNVERIFIED", sourceDocumentId: "S-3", sourcePage: null }],
  signals: [
    {
      ruleId: "weak-competition-near-budget", ruleVersion: 1, category: "ATTENTION", status: "FIRED", basedOnUnverified: true, unverifiedSourceIds: ["S-2"],
      inputs: { thresholdPercent: 98, tenders: [{ tenderId: "T-1", status: "FIRED", validBidCount: 1, contractAmountMnt: "298000000", tenderBudgetMnt: "300000000", ratioPercent: 99.3 }], reason: null, evidence: [] },
    },
  ],
} as unknown as ProjectPageData;

const sources = new Map(["S-1", "S-2", "S-3"].map((id) => [id, doc(id)]));
const out = projectExport(project, sources, "2026-11-15");

describe("project export", () => {
  it("is plain JSON: no BigInt or Date survives, and it round-trips", () => {
    const text = JSON.stringify(out);
    expect(JSON.parse(text)).toEqual(out);
  });

  it("carries the format, the data date and the disclaimer", () => {
    expect(out).toMatchObject({ format: EXPORT_FORMAT, dataAsOf: "2026-11-15", currency: "MNT", notice: DISCLAIMER });
  });

  it("writes amounts as whole-tögrög strings, exactly, and dates as YYYY-MM-DD", () => {
    // Larger than Number.MAX_SAFE_INTEGER allows? No, but a string never rounds either way.
    expect(out.budgetLines[0]).toMatchObject({ amountMnt: "4246070930000", decidedAt: "2025-12-18" });
    expect(out.tenders[0]).toMatchObject({ budgetAmountMnt: "300000000", publishedAt: "2026-04-01", openedAt: null });
    expect(out.tenders[0]!.bids[0]).toMatchObject({ priceMnt: "298000000", isWinner: true });
    expect(out.contracts[0]).toMatchObject({ amountMnt: "298000000", signedAt: "2026-06-01", startDate: null });
  });

  it("names financing as a share of the year's budget paid, never as progress", () => {
    expect(out.financingReports[0]).toMatchObject({ reportDate: "2026-10-31", percentOfYearBudgetPaid: 93.8 });
    expect(JSON.stringify(out)).not.toMatch(/"progress|"percent"|completion/i);
  });

  it("gives each signal its wording and its raw inputs", () => {
    expect(out.signals[0]).toMatchObject({
      ruleId: "weak-competition-near-budget",
      status: "FIRED",
      title: "Ганц хүчинтэй санал, гэрээний дүн тендерийн төсөвт ойр",
      lines: ["298,000,000 ₮ / 300,000,000 ₮ = 99.3% ≥ 98% (хүчинтэй санал: 1)"],
      basedOnUnverified: true,
      unverifiedSourceIds: ["S-2"],
    });
    expect(out.signals[0]!.inputs).toMatchObject({ thresholdPercent: 98 });
  });

  it("lists every cited source once, and every row points at one of them", () => {
    expect(out.sources.map((s) => s.id)).toEqual(["S-1", "S-2", "S-3"]);
    expect(out.sources[0]).toMatchObject({ url: "https://example.org/S-1", retrievedAt: "2026-11-14", publishedAt: null });
    const ids = new Set(out.sources.map((s) => s.id));
    const cited = [...out.budgetLines, ...out.tenders, ...out.tenders.flatMap((t) => t.bids), ...out.contracts, ...out.financingReports].map((r) => r.sourceDocumentId);
    expect(cited.every((id) => ids.has(id))).toBe(true);
  });

  it("has no physical milestone unless one is documented for the project", () => {
    expect(out.physicalMilestone).toBeNull();
    const withOne = projectExport({ ...project, id: "BZD-2026-060" } as ProjectPageData, sources, null);
    expect(withOne.physicalMilestone).toMatchObject({ date: "2025-08-01", sourceDocumentId: "kindergarten-64-extension-opening" });
    expect(withOne.sources.at(-1)).toMatchObject({ id: "kindergarten-64-extension-opening", url: "https://isee.mn/n/81137" });
  });

  it("keeps verification status on every row that has one", () => {
    expect(out.tenders[0]!.verificationStatus).toBe("UNVERIFIED");
    expect(out.budgetLines[0]!.verificationStatus).toBe("VERIFIED");
  });
});
