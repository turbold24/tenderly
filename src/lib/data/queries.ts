/**
 * Every database read the pages make. Called only from server components.
 * REJECTED rows are filtered out here, so no page can show one.
 */
import { cache } from "react";
import type { Prisma } from "@/generated/prisma/client";
import { isDemoProjectId, isDemoSourceDir } from "@/lib/demo/source";
import { getPrisma } from "@/lib/prisma";
import { RULES } from "@/lib/signals/rules";

const notRejected = { verificationStatus: { not: "REJECTED" } } as const;

/**
 * Narrows the list, supplier and coverage reads to one district's projects
 * (a code from lib/districts.ts); with no code they cover the whole city.
 */
const inDistrict = (districtCode?: string) => (districtCode ? { districtCode } : {});

export const getLatestImportRun = cache(async () =>
  getPrisma().importRun.findFirst({ orderBy: { ranAt: "desc" } }),
);

/**
 * On the demo site only (the latest import read a demo dataset): the
 * districts whose projects are real, by code. Null everywhere else, so
 * production never runs the query or shows the demo notice.
 */
export const getDemoRealDistricts = cache(async (): Promise<string[] | null> => {
  const run = await getLatestImportRun();
  if (!run || !isDemoSourceDir(run.sourceDir)) return null;
  const projects = await getPrisma().project.findMany({ select: { id: true, districtCode: true } });
  return [...new Set(projects.filter((p) => !isDemoProjectId(p.id)).map((p) => p.districtCode))];
});

/** The footer's data-status line: how much is recorded, rejected rows left out. */
export const getSiteCounts = cache(async () => {
  const prisma = getPrisma();
  const [projects, tenders, contracts] = await Promise.all([
    prisma.project.count(),
    prisma.tender.count({ where: notRejected }),
    prisma.contract.count({ where: notRejected }),
  ]);
  return { projects, tenders, contracts };
});

/** How many projects each district has; a district with none has no pages yet. */
export const getDistrictProjectCounts = cache(async () => {
  const rows = await getPrisma().project.groupBy({ by: ["districtCode"], _count: { _all: true } });
  return new Map(rows.map((r) => [r.districtCode, r._count._all]));
});

const projectPageInclude = {
  adminUnit: true,
  sourceDocument: true,
  budgetLines: { where: notRejected, include: { sourceDocument: true }, orderBy: [{ decidedAt: "asc" }, { id: "asc" }] },
  tenders: {
    where: notRejected,
    include: {
      sourceDocument: true,
      bids: { include: { sourceDocument: true, registerSourceDocument: true }, orderBy: { id: "asc" } },
      complaints: { include: { sourceDocument: true }, orderBy: [{ filedAt: "asc" }, { id: "asc" }] },
    },
    orderBy: { id: "asc" },
  },
  contracts: {
    where: notRejected,
    include: { sourceDocument: true, amendmentSourceDocument: true, handoverSourceDocument: true, registerSourceDocument: true },
    orderBy: { id: "asc" },
  },
  progressReports: { where: notRejected, include: { sourceDocument: true }, orderBy: [{ reportDate: "desc" }, { id: "asc" }] },
  signals: true,
} satisfies Prisma.ProjectInclude;

export type ProjectPageData = Prisma.ProjectGetPayload<{ include: typeof projectPageInclude }>;
export type SourceDocumentData = ProjectPageData["budgetLines"][number]["sourceDocument"];

export const getProjectPage = cache(async (slug: string) => {
  const project = await getPrisma().project.findUnique({ where: { slug }, include: projectPageInclude });
  if (!project) return null;

  const order = new Map(RULES.map((r, i) => [r.id, i]));
  project.signals.sort((a, b) => (order.get(a.ruleId) ?? 99) - (order.get(b.ruleId) ?? 99));

  // Signals only cite rows of this project, so their documents are all here.
  const documents = [
    project.sourceDocument,
    ...project.budgetLines.map((l) => l.sourceDocument),
    ...project.tenders.flatMap((t) => [t.sourceDocument, ...t.bids.flatMap((b) => [b.sourceDocument, b.registerSourceDocument]), ...t.complaints.map((c) => c.sourceDocument)]),
    ...project.contracts.flatMap((c) => [c.sourceDocument, c.amendmentSourceDocument, c.handoverSourceDocument, c.registerSourceDocument]),
    ...project.progressReports.map((r) => r.sourceDocument),
  ].filter((d): d is SourceDocumentData => d !== null);
  return { project, sources: new Map(documents.map((d) => [d.id, d])) };
});

/**
 * Each project's latest non-rejected funding report, with what
 * lib/funding.ts needs to read the paid amount from it.
 */
export async function getLatestFundingReports(districtCode?: string) {
  return getPrisma().progressReport.findMany({
    where: { ...notRejected, project: inDistrict(districtCode) },
    distinct: ["projectId"],
    orderBy: [{ projectId: "asc" }, { reportDate: "desc" }, { id: "asc" }],
    select: { projectId: true, reportDate: true, percent: true, note: true, paidAmountMnt: true, yearBudgetAmountMnt: true },
  });
}

/** A project's recorded index entries, oldest first (ProjectRiskIndexHistory). */
export const getRiskIndexHistory = cache(async (projectId: string) =>
  getPrisma().projectRiskIndexHistory.findMany({ where: { projectId }, orderBy: [{ computedAt: "asc" }, { id: "asc" }] }),
);

export async function getProjectList(districtCode?: string) {
  return getPrisma().project.findMany({
    where: inDistrict(districtCode),
    orderBy: { id: "asc" },
    include: {
      adminUnit: true,
      budgetLines: {
        where: notRejected,
        select: { kind: true, amountScope: true, budgetLevel: true, amountMnt: true, decidedAt: true, verificationStatus: true },
      },
      signals: { where: { status: "FIRED" }, select: { ruleId: true, category: true, basedOnUnverified: true } },
    },
  });
}

/** The projects and tender codes the header search finds (lib/search.ts); suppliers come from getSupplierRows. */
export async function getSearchRows() {
  const prisma = getPrisma();
  const [projects, tenders] = await Promise.all([
    prisma.project.findMany({ select: { slug: true, id: true, name: true, districtCode: true }, orderBy: { id: "asc" } }),
    prisma.tender.findMany({
      where: { ...notRejected, tenderCode: { not: null } },
      select: { tenderCode: true, project: { select: { slug: true, name: true } } },
      orderBy: { id: "asc" },
    }),
  ]);
  return { projects, tenders };
}

/**
 * Every non-rejected contract and every bid of a non-rejected tender, with
 * the project each belongs to: the rows the supplier pages are built from
 * (lib/data/suppliers.ts).
 */
export const getSupplierRows = cache(async (districtCode?: string) => {
  const prisma = getPrisma();
  const project = { select: { id: true, slug: true, name: true, districtCode: true } } as const;
  const scope = inDistrict(districtCode);
  const [contracts, bids] = await Promise.all([
    prisma.contract.findMany({
      where: { ...notRejected, project: scope },
      include: { project, sourceDocument: true, registerSourceDocument: true },
      orderBy: [{ projectId: "asc" }, { id: "asc" }],
    }),
    prisma.bid.findMany({
      where: { tender: { ...notRejected, project: scope } },
      include: { sourceDocument: true, registerSourceDocument: true, tender: { select: { id: true, tenderCode: true, verificationStatus: true, project } } },
      orderBy: [{ tenderId: "asc" }, { id: "asc" }],
    }),
  ]);
  return { contracts, bids };
});

export type SupplierRows = Awaited<ReturnType<typeof getSupplierRows>>;

/**
 * What the bidding network (lib/data/bid-network.ts) needs beside the supplier
 * rows: every non-rejected tender with its project, notes (they record the
 * invitation number) and complaint count, and the blacklisted register numbers.
 */
export const getNetworkRows = cache(async () => {
  const prisma = getPrisma();
  const [tenders, blacklist] = await Promise.all([
    prisma.tender.findMany({
      where: notRejected,
      select: { id: true, notes: true, project: { select: { id: true, slug: true, name: true } }, _count: { select: { complaints: true } } },
      orderBy: { id: "asc" },
    }),
    prisma.blacklistEntry.findMany({ select: { supplierRegister: true } }),
  ]);
  return { tenders, blacklist };
});

/**
 * The rows the evidence network is built from (lib/data/evidence-network.ts):
 * every source document, the projects in scope, and one fact per row that
 * cites a document. REJECTED rows are left out, as everywhere.
 */
export const getEvidenceRows = cache(async (districtCode?: string) => {
  const prisma = getPrisma();
  const scope = inDistrict(districtCode);
  const live = { ...notRejected, project: scope };
  const [documents, projects, budgetLines, tenders, bids, contracts, reports, complaints, blacklist] = await Promise.all([
    prisma.sourceDocument.findMany({ select: { id: true, title: true, url: true, publisher: true, docType: true }, orderBy: { id: "asc" } }),
    prisma.project.findMany({ where: scope, select: { id: true, slug: true, name: true, sourceDocumentId: true }, orderBy: { id: "asc" } }),
    prisma.budgetLine.findMany({ where: live, select: { projectId: true, sourceDocumentId: true } }),
    prisma.tender.findMany({ where: live, select: { projectId: true, sourceDocumentId: true } }),
    prisma.bid.findMany({ where: { tender: live }, select: { sourceDocumentId: true, registerSourceDocumentId: true, tender: { select: { projectId: true } } } }),
    prisma.contract.findMany({
      where: live,
      select: { projectId: true, sourceDocumentId: true, registerSourceDocumentId: true, amendmentSourceDocumentId: true, handoverSourceDocumentId: true },
    }),
    prisma.progressReport.findMany({ where: live, select: { projectId: true, sourceDocumentId: true } }),
    prisma.complaint.findMany({ where: { tender: live }, select: { sourceDocumentId: true, tender: { select: { projectId: true } } } }),
    prisma.blacklistEntry.findMany({ select: { sourceDocumentId: true } }),
  ]);
  const facts: { documentId: string; projectId: string }[] = [];
  const cite = (projectId: string, ...documentIds: (string | null)[]) => {
    for (const documentId of documentIds) if (documentId) facts.push({ documentId, projectId });
  };
  for (const p of projects) cite(p.id, p.sourceDocumentId);
  for (const b of budgetLines) cite(b.projectId, b.sourceDocumentId);
  for (const t of tenders) cite(t.projectId, t.sourceDocumentId);
  for (const b of bids) cite(b.tender.projectId, b.sourceDocumentId, b.registerSourceDocumentId);
  for (const c of contracts) cite(c.projectId, c.sourceDocumentId, c.registerSourceDocumentId, c.amendmentSourceDocumentId, c.handoverSourceDocumentId);
  for (const r of reports) cite(r.projectId, r.sourceDocumentId);
  for (const c of complaints) cite(c.tender.projectId, c.sourceDocumentId);
  return {
    documents,
    projects: projects.map((p) => ({ id: p.id, slug: p.slug, name: p.name })),
    facts,
    otherUse: blacklist.map((b) => b.sourceDocumentId),
  };
});

/** The rows the data-coverage page counts (lib/data/coverage.ts). REJECTED rows are left out, as everywhere. */
export const getCoverageRows = cache(async (districtCode?: string) => {
  const prisma = getPrisma();
  const scope = inDistrict(districtCode);
  const [projects, tenders, contracts, bids, signals] = await Promise.all([
    prisma.project.findMany({
      where: scope,
      select: {
        id: true,
        tenderSearchStatus: true,
        contractSearchStatus: true,
        progressSearchStatus: true,
        budgetLines: { where: notRejected, select: { verificationStatus: true } },
        progressReports: { where: notRejected, select: { verificationStatus: true } },
      },
    }),
    prisma.tender.findMany({
      where: { ...notRejected, project: scope },
      select: {
        projectId: true,
        publishedAt: true,
        openedAt: true,
        budgetAmountMnt: true,
        bidListStatus: true,
        verificationStatus: true,
        _count: { select: { bids: true } },
      },
    }),
    prisma.contract.findMany({
      where: { ...notRejected, project: scope },
      select: {
        projectId: true,
        tenderId: true,
        supplierRegister: true,
        signedAt: true,
        startDate: true,
        endDate: true,
        handedOverAt: true,
        verificationStatus: true,
      },
    }),
    prisma.bid.findMany({
      where: { tender: { ...notRejected, project: scope } },
      select: { supplierRegister: true, priceMnt: true, evaluationStatus: true },
    }),
    prisma.signal.groupBy({ by: ["ruleId", "status"], where: { project: scope }, _count: { _all: true } }),
  ]);
  return { projects, tenders, contracts, bids, signals: signals.map((s) => ({ ruleId: s.ruleId, status: s.status, count: s._count._all })) };
});

export type CoverageRows = Awaited<ReturnType<typeof getCoverageRows>>;

/**
 * Per project, what the gap queue reads (lib/data/gaps.ts): the search
 * statuses, the budget lines its size is taken from, and the few fields of
 * its tenders, contracts and reports that say what is still missing.
 * REJECTED rows are left out, as everywhere.
 */
export const getGapRows = cache(async (districtCode?: string) =>
  getPrisma().project.findMany({
    where: inDistrict(districtCode),
    orderBy: { id: "asc" },
    select: {
      id: true,
      slug: true,
      name: true,
      districtCode: true,
      tenderSearchStatus: true,
      contractSearchStatus: true,
      progressSearchStatus: true,
      budgetLines: {
        where: notRejected,
        select: { kind: true, amountScope: true, budgetLevel: true, amountMnt: true, decidedAt: true, verificationStatus: true },
      },
      tenders: {
        where: notRejected,
        orderBy: { id: "asc" },
        select: { id: true, tenderCode: true, bidListStatus: true, verificationStatus: true },
      },
      contracts: { where: notRejected, select: { handedOverAt: true, verificationStatus: true } },
      progressReports: { where: notRejected, select: { verificationStatus: true } },
    },
  }),
);

export type GapRows = Awaited<ReturnType<typeof getGapRows>>;

/** How many imports the "what's new" page goes back. */
const CHANGE_IMPORTS = 20;

/**
 * The "what's new" entries of the latest imports that changed something
 * (lib/data/changes.ts groups them), and the projects that still have a page.
 */
export const getImportChanges = cache(async (districtCode?: string) => {
  const prisma = getPrisma();
  const scope = inDistrict(districtCode);
  const imports = await prisma.importChange.findMany({
    where: scope,
    distinct: ["importedAt"],
    orderBy: { importedAt: "desc" },
    take: CHANGE_IMPORTS,
    select: { importedAt: true },
  });
  const [changes, projects] = await Promise.all([
    prisma.importChange.findMany({
      where: { ...scope, importedAt: { in: imports.map((i) => i.importedAt) } },
      orderBy: [{ importedAt: "desc" }, { id: "asc" }],
    }),
    prisma.project.findMany({ where: scope, select: { id: true, slug: true } }),
  ]);
  return { changes, projects };
});

export type ImportChangeRows = Awaited<ReturnType<typeof getImportChanges>>;
