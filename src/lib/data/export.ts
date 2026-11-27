/**
 * One project as a downloadable JSON document: everything the project page
 * shows, with the same rules (REJECTED rows are never in it; UNVERIFIED rows
 * carry their status). Amounts are whole tögrög as strings, because they can
 * exceed what a JSON number holds exactly; dates are YYYY-MM-DD.
 *
 * Every row names its source by `sourceDocumentId`; the documents are listed
 * once under `sources`. Signals carry both their page wording and the raw
 * inputs, so a reader can recompute them.
 */
import { formatIsoDate } from "@/lib/dates";
import { getDistrict } from "@/lib/districts";
import { DISCLAIMER } from "@/lib/labels";
import { describeSignal } from "@/lib/signals/messages";
import type { Json } from "@/lib/signals/types";
import { physicalMilestones } from "./physical-milestones";
import type { ProjectPageData, SourceDocumentData } from "./queries";

export const EXPORT_FORMAT = "tenderly-project/1";

const date = (d: Date | null | undefined): string | null => (d ? formatIsoDate(d) : null);
const amount = (a: bigint | null | undefined): string | null => (a === null || a === undefined ? null : a.toString());

export function projectExport(project: ProjectPageData, sources: Map<string, SourceDocumentData>, asOf: string | null) {
  // The documented physical event some projects have (shown on the page too); its source joins the list.
  const milestone = physicalMilestones[project.id] ?? null;
  const documents = [...sources.values(), ...(milestone ? [milestone.source] : [])];
  return {
    format: EXPORT_FORMAT,
    notice: DISCLAIMER,
    dataAsOf: asOf,
    currency: "MNT",
    project: {
      id: project.id,
      slug: project.slug,
      name: project.name,
      fiscalYear: project.fiscalYear,
      district: { code: project.districtCode, name: getDistrict(project.districtCode)?.name ?? null },
      adminUnit: project.adminUnit ? { code: project.adminUnit.code, name: project.adminUnit.name } : null,
      location: project.lat !== null && project.lng !== null ? { lat: project.lat, lng: project.lng, note: project.locationNote } : null,
      sourceDocumentId: project.sourceDocumentId,
      searchStatus: {
        tender: project.tenderSearchStatus,
        contract: project.contractSearchStatus,
        financing: project.progressSearchStatus,
      },
    },
    budgetLines: project.budgetLines.map((b) => ({
      kind: b.kind,
      amountScope: b.amountScope,
      budgetLevel: b.budgetLevel,
      amountMnt: amount(b.amountMnt),
      amountText: b.amountText,
      resolutionNo: b.resolutionNo,
      decidedAt: date(b.decidedAt),
      verificationStatus: b.verificationStatus,
      sourceDocumentId: b.sourceDocumentId,
      sourcePage: b.sourcePage,
    })),
    tenders: project.tenders.map((t) => ({
      id: t.id,
      tenderCode: t.tenderCode,
      invitationId: t.invitationId,
      procuringEntity: t.procuringEntity,
      method: t.method,
      budgetAmountMnt: amount(t.budgetAmountMnt),
      publishedAt: date(t.publishedAt),
      openedAt: date(t.openedAt),
      status: t.status,
      matchMethod: t.matchMethod,
      linkNote: t.linkNote,
      bidListStatus: t.bidListStatus,
      reportedBidderCount: t.reportedBidderCount,
      verificationStatus: t.verificationStatus,
      sourceDocumentId: t.sourceDocumentId,
      bids: t.bids.map((b) => ({
        supplierName: b.supplierName,
        supplierRegister: b.supplierRegister,
        // Set when the register was taken from that document (a state-registry record), matched by the supplier's name.
        registerSourceDocumentId: b.registerSourceDocumentId,
        priceMnt: amount(b.priceMnt),
        evaluationStatus: b.evaluationStatus,
        isWinner: b.isWinner,
        comment: b.comment,
        sourceDocumentId: b.sourceDocumentId,
      })),
    })),
    contracts: project.contracts.map((c) => ({
      tenderId: c.tenderId,
      supplierName: c.supplierName,
      supplierRegister: c.supplierRegister,
      registerSourceDocumentId: c.registerSourceDocumentId,
      amountMnt: amount(c.amountMnt),
      signedAt: date(c.signedAt),
      startDate: date(c.startDate),
      endDate: date(c.endDate),
      extendedEndDate: date(c.extendedEndDate),
      handedOverAt: date(c.handedOverAt),
      verificationStatus: c.verificationStatus,
      sourceDocumentId: c.sourceDocumentId,
      sourcePage: c.sourcePage,
      amendmentSourceDocumentId: c.amendmentSourceDocumentId,
      handoverSourceDocumentId: c.handoverSourceDocumentId,
    })),
    // Financial execution: the share of that year's budget paid by reportDate, never physical progress.
    financingReports: project.progressReports.map((r) => ({
      reportDate: date(r.reportDate),
      percentOfYearBudgetPaid: r.percent,
      note: r.note,
      verificationStatus: r.verificationStatus,
      sourceDocumentId: r.sourceDocumentId,
      sourcePage: r.sourcePage,
    })),
    physicalMilestone: milestone
      ? { date: milestone.date, description: milestone.description, sourceDocumentId: milestone.source.id }
      : null,
    signals: project.signals.map((s) => {
      const text = describeSignal({ ruleId: s.ruleId, status: s.status, inputs: s.inputs as Json });
      return {
        ruleId: s.ruleId,
        ruleVersion: s.ruleVersion,
        category: s.category,
        status: s.status,
        title: text.title,
        lines: text.lines,
        reason: text.reason,
        basedOnUnverified: s.basedOnUnverified,
        unverifiedSourceIds: s.unverifiedSourceIds,
        inputs: s.inputs,
      };
    }),
    sources: documents.map((d) => ({
      id: d.id,
      title: d.title,
      publisher: d.publisher,
      docType: d.docType,
      url: d.url,
      archiveUrl: d.archiveUrl,
      publishedAt: date(d.publishedAt),
      retrievedAt: date(d.retrievedAt),
    })),
  };
}

export type ProjectExport = ReturnType<typeof projectExport>;
