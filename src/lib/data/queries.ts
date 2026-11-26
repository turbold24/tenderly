/**
 * Every database read the pages make. Called only from server components.
 * REJECTED rows are filtered out here, so no page can show one.
 */
import { cache } from "react";
import type { Prisma } from "@/generated/prisma/client";
import { getPrisma } from "@/lib/prisma";
import { RULES } from "@/lib/signals/rules";

const notRejected = { verificationStatus: { not: "REJECTED" } } as const;

export const getLatestImportRun = cache(async () =>
  getPrisma().importRun.findFirst({ orderBy: { ranAt: "desc" } }),
);

const projectPageInclude = {
  adminUnit: true,
  sourceDocument: true,
  budgetLines: { where: notRejected, include: { sourceDocument: true }, orderBy: [{ decidedAt: "asc" }, { id: "asc" }] },
  tenders: {
    where: notRejected,
    include: { sourceDocument: true, bids: { include: { sourceDocument: true }, orderBy: { id: "asc" } } },
    orderBy: { id: "asc" },
  },
  contracts: {
    where: notRejected,
    include: { sourceDocument: true, amendmentSourceDocument: true, handoverSourceDocument: true },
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
    ...project.tenders.flatMap((t) => [t.sourceDocument, ...t.bids.map((b) => b.sourceDocument)]),
    ...project.contracts.flatMap((c) => [c.sourceDocument, c.amendmentSourceDocument, c.handoverSourceDocument]),
    ...project.progressReports.map((r) => r.sourceDocument),
  ].filter((d): d is SourceDocumentData => d !== null);
  return { project, sources: new Map(documents.map((d) => [d.id, d])) };
});

export async function getProjectList() {
  return getPrisma().project.findMany({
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

/**
 * Every non-rejected contract and every bid of a non-rejected tender, with
 * the project each belongs to: the rows the supplier pages are built from
 * (lib/data/suppliers.ts).
 */
export const getSupplierRows = cache(async () => {
  const prisma = getPrisma();
  const project = { select: { id: true, slug: true, name: true } } as const;
  const [contracts, bids] = await Promise.all([
    prisma.contract.findMany({
      where: notRejected,
      include: { project, sourceDocument: true },
      orderBy: [{ projectId: "asc" }, { id: "asc" }],
    }),
    prisma.bid.findMany({
      where: { tender: notRejected },
      include: { sourceDocument: true, tender: { select: { id: true, tenderCode: true, verificationStatus: true, project } } },
      orderBy: [{ tenderId: "asc" }, { id: "asc" }],
    }),
  ]);
  return { contracts, bids };
});

export type SupplierRows = Awaited<ReturnType<typeof getSupplierRows>>;
