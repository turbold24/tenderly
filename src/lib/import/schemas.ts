/**
 * Row schemas, one per CSV file. Each takes the row's cells (keyed by column
 * name) and produces the matching Prisma create input. Checks that need only
 * the current row live here; checks across rows and files live in
 * validate.ts.
 *
 * Column names here are the single source of truth for the CSV headers and
 * for docs/sheets.md (a test checks that the doc lists exactly these).
 */
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import {
  AdminUnitLevel,
  AmountScope,
  AmountUnit,
  BidListStatus,
  BudgetLevel,
  BudgetLineKind,
  DocType,
  EvaluationStatus,
  MatchMethod,
  ProcurementMethod,
  TenderStatus,
  VerificationStatus,
} from "@/generated/prisma/enums";
import { type AmountText, toMnt } from "./amount";
import {
  amountField,
  booleanField,
  companyRegisterField,
  dateField,
  enumField,
  idField,
  optionalAmountField,
  optionalDateField,
  optionalDecimalField,
  optionalEnumField,
  optionalIdField,
  optionalIntField,
  optionalSha256Field,
  optionalText,
  optionalUrlField,
  percentField,
  requiredText,
  slugField,
  urlField,
  yearField,
} from "./fields";
import type { TableName } from "./tables";

/** Generous box around Ulaanbaatar; catches swapped or mistyped coordinates. */
export const ULAANBAATAR_BOUNDS = { minLat: 47.6, maxLat: 48.3, minLng: 106.5, maxLng: 107.6 };

const MAX_PAGE = 10_000;
const MAX_BIDDERS = 1_000;

function issue(ctx: z.RefinementCtx, column: string, message: string): void {
  ctx.addIssue({ code: "custom", message, path: [column] });
}

function convertAmount(
  ctx: z.RefinementCtx,
  column: string,
  amount: AmountText,
  unit: AmountUnit,
): bigint {
  const result = toMnt(amount, unit);
  if (result.ok) return result.value;
  issue(ctx, column, result.reason);
  return 0n; // never stored: the issue makes the row invalid
}

/** An amount and its unit must be filled in together or left blank together. */
function optionalAmountPair(
  ctx: z.RefinementCtx,
  amountColumn: string,
  unitColumn: string,
  amount: AmountText | null,
  unit: AmountUnit | null,
): { mnt: bigint; unit: AmountUnit; text: string } | null {
  if (amount === null && unit === null) return null;
  if (amount === null) {
    issue(ctx, amountColumn, `is blank but ${unitColumn} is filled in; fill in both or neither`);
    return null;
  }
  if (unit === null) {
    issue(ctx, unitColumn, `is required when ${amountColumn} is filled in`);
    return null;
  }
  return { mnt: convertAmount(ctx, amountColumn, amount, unit), unit, text: amount.raw };
}

function isBefore(a: Date | null, b: Date | null): boolean {
  return a !== null && b !== null && a.getTime() < b.getTime();
}

// ---------------------------------------------------------------- admin_units

export const adminUnitColumns = z.object({
  code: idField(),
  name: requiredText(),
  level: enumField(AdminUnitLevel),
  parent_code: optionalIdField(),
});

export const adminUnitRow = adminUnitColumns.transform(
  (r, ctx): Prisma.AdminUnitCreateManyInput => {
    if (r.parent_code === r.code) issue(ctx, "parent_code", "must not be the unit's own code");
    return { code: r.code, name: r.name, level: r.level, parentCode: r.parent_code };
  },
);

// ----------------------------------------------------------- source_documents

export const sourceDocumentColumns = z.object({
  id: idField(),
  url: urlField(),
  archive_url: optionalUrlField(),
  file_path: optionalText(),
  publisher: requiredText(),
  title: requiredText(),
  doc_type: enumField(DocType),
  published_at: optionalDateField(),
  retrieved_at: dateField(),
  sha256: optionalSha256Field(),
});

export const sourceDocumentRow = sourceDocumentColumns.transform(
  (r, ctx): Prisma.SourceDocumentCreateManyInput => {
    if (isBefore(r.retrieved_at, r.published_at)) {
      issue(ctx, "retrieved_at", "is earlier than published_at");
    }
    return {
      id: r.id,
      url: r.url,
      archiveUrl: r.archive_url,
      filePath: r.file_path,
      publisher: r.publisher,
      title: r.title,
      docType: r.doc_type,
      publishedAt: r.published_at,
      retrievedAt: r.retrieved_at,
      sha256: r.sha256,
    };
  },
);

// ------------------------------------------------------------------- projects

export const projectColumns = z.object({
  id: idField(),
  slug: slugField(),
  name: requiredText(),
  admin_unit_code: idField(),
  fiscal_year: yearField(),
  lat: optionalDecimalField(),
  lng: optionalDecimalField(),
  location_note: optionalText(),
});

export const projectRow = projectColumns.transform((r, ctx): Prisma.ProjectCreateManyInput => {
  if ((r.lat === null) !== (r.lng === null)) {
    issue(ctx, r.lat === null ? "lat" : "lng", "lat and lng must be filled in together");
  } else if (r.lat !== null && r.lng !== null) {
    const b = ULAANBAATAR_BOUNDS;
    if (r.lat < b.minLat || r.lat > b.maxLat || r.lng < b.minLng || r.lng > b.maxLng) {
      issue(
        ctx,
        "lat",
        `point ${r.lat}, ${r.lng} is outside Ulaanbaatar; check the numbers and that lat (≈47.9) and lng (≈106.9) are not swapped`,
      );
    }
    if (r.location_note === null) {
      issue(ctx, "location_note", "is required when lat/lng are filled in: say how the point was found");
    }
  }
  return {
    id: r.id,
    slug: r.slug,
    name: r.name,
    adminUnitCode: r.admin_unit_code,
    fiscalYear: r.fiscal_year,
    lat: r.lat,
    lng: r.lng,
    locationNote: r.location_note,
  };
});

// --------------------------------------------------------------- budget_lines

export const budgetLineColumns = z.object({
  project_id: idField(),
  kind: enumField(BudgetLineKind),
  amount_scope: enumField(AmountScope),
  budget_level: enumField(BudgetLevel),
  amount: amountField(),
  amount_unit: enumField(AmountUnit),
  resolution_no: requiredText(),
  decided_at: dateField(),
  source_document_id: idField(),
  source_page: optionalIntField(1, MAX_PAGE),
});

export const budgetLineRow = budgetLineColumns.transform(
  (r, ctx): Prisma.BudgetLineCreateManyInput => ({
    projectId: r.project_id,
    kind: r.kind,
    amountScope: r.amount_scope,
    budgetLevel: r.budget_level,
    amountMnt: convertAmount(ctx, "amount", r.amount, r.amount_unit),
    amountUnit: r.amount_unit,
    originalAmountText: r.amount.raw,
    resolutionNo: r.resolution_no,
    decidedAt: r.decided_at,
    sourceDocumentId: r.source_document_id,
    sourcePage: r.source_page,
  }),
);

// -------------------------------------------------------------------- tenders

export const tenderColumns = z.object({
  id: idField(),
  project_id: idField(),
  tender_code: requiredText(),
  invitation_id: optionalText(),
  procuring_entity: requiredText(),
  method: enumField(ProcurementMethod),
  budget_amount: optionalAmountField(),
  budget_amount_unit: optionalEnumField(AmountUnit),
  published_at: optionalDateField(),
  opened_at: optionalDateField(),
  status: enumField(TenderStatus),
  match_method: enumField(MatchMethod),
  verification_status: enumField(VerificationStatus),
  verified_at: optionalDateField(),
  link_note: optionalText(),
  bid_list_status: enumField(BidListStatus),
  reported_bidder_count: optionalIntField(0, MAX_BIDDERS),
  source_document_id: idField(),
});

export const tenderRow = tenderColumns.transform((r, ctx): Prisma.TenderCreateManyInput => {
  const budget = optionalAmountPair(
    ctx,
    "budget_amount",
    "budget_amount_unit",
    r.budget_amount,
    r.budget_amount_unit,
  );
  if (r.verification_status === "VERIFIED" && r.verified_at === null) {
    issue(ctx, "verified_at", "is required when verification_status is VERIFIED");
  }
  if (r.match_method === "MANUAL" && r.link_note === null) {
    issue(ctx, "link_note", "is required when match_method is MANUAL: explain why this tender belongs to the project");
  }
  if (isBefore(r.opened_at, r.published_at)) {
    issue(ctx, "opened_at", "is earlier than published_at");
  }
  return {
    id: r.id,
    projectId: r.project_id,
    tenderCode: r.tender_code,
    invitationId: r.invitation_id,
    procuringEntity: r.procuring_entity,
    method: r.method,
    budgetAmountMnt: budget?.mnt ?? null,
    budgetAmountUnit: budget?.unit ?? null,
    originalBudgetAmountText: budget?.text ?? null,
    publishedAt: r.published_at,
    openedAt: r.opened_at,
    status: r.status,
    matchMethod: r.match_method,
    verificationStatus: r.verification_status,
    verifiedAt: r.verified_at,
    linkNote: r.link_note,
    bidListStatus: r.bid_list_status,
    reportedBidderCount: r.reported_bidder_count,
    sourceDocumentId: r.source_document_id,
  };
});

// ----------------------------------------------------------------------- bids

export const bidColumns = z.object({
  tender_id: idField(),
  supplier_register: companyRegisterField(),
  supplier_name: requiredText(),
  price: optionalAmountField(),
  price_unit: optionalEnumField(AmountUnit),
  evaluation_status: enumField(EvaluationStatus),
  is_winner: booleanField(),
  comment: optionalText(),
  source_document_id: idField(),
});

export const bidRow = bidColumns.transform((r, ctx): Prisma.BidCreateManyInput => {
  const price = optionalAmountPair(ctx, "price", "price_unit", r.price, r.price_unit);
  if (r.is_winner && r.evaluation_status !== "VALID") {
    issue(ctx, "is_winner", `a winning bid must have evaluation_status VALID (got ${r.evaluation_status})`);
  }
  return {
    tenderId: r.tender_id,
    supplierRegister: r.supplier_register,
    supplierName: r.supplier_name,
    priceMnt: price?.mnt ?? null,
    priceUnit: price?.unit ?? null,
    originalPriceText: price?.text ?? null,
    evaluationStatus: r.evaluation_status,
    isWinner: r.is_winner,
    comment: r.comment,
    sourceDocumentId: r.source_document_id,
  };
});

// ------------------------------------------------------------------ contracts

export const contractColumns = z.object({
  project_id: idField(),
  tender_id: optionalIdField(),
  supplier_register: companyRegisterField(),
  supplier_name: requiredText(),
  amount: amountField(),
  amount_unit: enumField(AmountUnit),
  signed_at: optionalDateField(),
  start_date: optionalDateField(),
  end_date: optionalDateField(),
  extended_end_date: optionalDateField(),
  extension_source_document_id: optionalIdField(),
  handed_over_at: optionalDateField(),
  handover_source_document_id: optionalIdField(),
  source_document_id: idField(),
  source_page: optionalIntField(1, MAX_PAGE),
});

export const contractRow = contractColumns.transform((r, ctx): Prisma.ContractCreateManyInput => {
  if (isBefore(r.end_date, r.start_date)) issue(ctx, "end_date", "is earlier than start_date");
  if (r.extended_end_date !== null) {
    if (r.end_date === null) {
      issue(ctx, "end_date", "is required when extended_end_date is filled in (the original end date)");
    } else if (r.extended_end_date.getTime() <= r.end_date.getTime()) {
      issue(ctx, "extended_end_date", "must be later than end_date");
    }
    if (r.extension_source_document_id === null) {
      issue(ctx, "extension_source_document_id", "is required when extended_end_date is filled in: which document extended the contract?");
    }
  } else if (r.extension_source_document_id !== null) {
    issue(ctx, "extension_source_document_id", "must be blank when extended_end_date is blank");
  }
  if (r.handed_over_at !== null && r.handover_source_document_id === null) {
    issue(ctx, "handover_source_document_id", "is required when handed_over_at is filled in: which document records the handover?");
  }
  if (r.handed_over_at === null && r.handover_source_document_id !== null) {
    issue(ctx, "handover_source_document_id", "must be blank when handed_over_at is blank");
  }
  return {
    projectId: r.project_id,
    tenderId: r.tender_id,
    supplierRegister: r.supplier_register,
    supplierName: r.supplier_name,
    amountMnt: convertAmount(ctx, "amount", r.amount, r.amount_unit),
    amountUnit: r.amount_unit,
    originalAmountText: r.amount.raw,
    signedAt: r.signed_at,
    startDate: r.start_date,
    endDate: r.end_date,
    extendedEndDate: r.extended_end_date,
    extensionSourceDocumentId: r.extension_source_document_id,
    handedOverAt: r.handed_over_at,
    handoverSourceDocumentId: r.handover_source_document_id,
    sourceDocumentId: r.source_document_id,
    sourcePage: r.source_page,
  };
});

// ----------------------------------------------------------- progress_reports

export const progressReportColumns = z.object({
  project_id: idField(),
  report_date: dateField(),
  percent: percentField(),
  note: optionalText(),
  source_document_id: idField(),
  source_page: optionalIntField(1, MAX_PAGE),
});

export const progressReportRow = progressReportColumns.transform(
  (r): Prisma.ProgressReportCreateManyInput => ({
    projectId: r.project_id,
    reportDate: r.report_date,
    percent: r.percent,
    note: r.note,
    sourceDocumentId: r.source_document_id,
    sourcePage: r.source_page,
  }),
);

// ------------------------------------------------------------------- registry

export const ROW_SCHEMAS = {
  admin_units: adminUnitRow,
  source_documents: sourceDocumentRow,
  projects: projectRow,
  budget_lines: budgetLineRow,
  tenders: tenderRow,
  bids: bidRow,
  contracts: contractRow,
  progress_reports: progressReportRow,
} as const satisfies Record<TableName, z.ZodType>;

export const COLUMNS: Record<TableName, readonly string[]> = {
  admin_units: Object.keys(adminUnitColumns.shape),
  source_documents: Object.keys(sourceDocumentColumns.shape),
  projects: Object.keys(projectColumns.shape),
  budget_lines: Object.keys(budgetLineColumns.shape),
  tenders: Object.keys(tenderColumns.shape),
  bids: Object.keys(bidColumns.shape),
  contracts: Object.keys(contractColumns.shape),
  progress_reports: Object.keys(progressReportColumns.shape),
};

export type RowOutput<T extends TableName> = z.output<(typeof ROW_SCHEMAS)[T]>;
