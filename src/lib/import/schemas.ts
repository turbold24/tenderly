/**
 * Row schemas, one per CSV file. Each takes the row's cells (keyed by column
 * name) and produces the matching Prisma create input. Checks that need only
 * the current row live here; checks across rows and files live in
 * validate.ts.
 *
 * Column names follow data/template/ (the Google Sheet's row 5); a test
 * checks that they match exactly. Blank dropdowns that have a "not known"
 * value (UNKNOWN, UNVERIFIED, NOT_SEARCHED) become that value.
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
  ComplaintOutcome,
  SearchStatus,
  TenderStatus,
  VerificationStatus,
} from "@/generated/prisma/enums";
import { AIMAGS, DISTRICT_CODES, getUnit, unitFromProjectId } from "@/lib/districts";
import { type AmountText, toMnt } from "./amount";
import {
  amountField,
  booleanField,
  dateField,
  enumField,
  enumFieldOr,
  idField,
  optionalAmountField,
  optionalBooleanField,
  companyRegisterField,
  optionalCompanyRegisterField,
  optionalDateField,
  optionalDateTimeField,
  optionalDecimalField,
  optionalEnumField,
  optionalIdField,
  optionalIntField,
  optionalText,
  optionalTimeField,
  optionalUrlField,
  parseClock,
  percentField,
  requiredText,
  urlField,
  yearField,
} from "./fields";
import type { TableName } from "./tables";

/** Generous box around Ulaanbaatar; catches swapped or mistyped coordinates. */
export const ULAANBAATAR_BOUNDS = { minLat: 47.6, maxLat: 48.3, minLng: 106.5, maxLng: 107.6 };
/** The same for an aimag's project: the country, with a little room. */
export const MONGOLIA_BOUNDS = { minLat: 41.5, maxLat: 52.2, minLng: 87.7, maxLng: 120 };

const MAX_BIDDERS = 1_000;
/** No tender or contract is extended this often; catches a date typed into a count. */
const MAX_EXTENSIONS = 50;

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

/** A fact's date, its evidence document and page go together. */
function evidenceGroup(
  ctx: z.RefinementCtx,
  date: { column: string; value: Date | null },
  document: { column: string; value: string | null },
  page: { column: string; value: string | null },
  what: string,
): void {
  if (date.value !== null && document.value === null) {
    issue(ctx, document.column, `is required when ${date.column} is filled in: which document shows the ${what}?`);
  }
  if (date.value === null && document.value !== null) {
    issue(ctx, document.column, `must be blank when ${date.column} is blank`);
  }
  if (document.value === null && page.value !== null) {
    issue(ctx, page.column, `must be blank when ${document.column} is blank`);
  }
}

function isBefore(a: Date | null, b: Date | null): boolean {
  return a !== null && b !== null && a.getTime() < b.getTime();
}

const pageField = optionalText;
const notesField = optionalText;

// ---------------------------------------------------------------- admin_units

export const adminUnitColumns = z.object({
  admin_unit_code: idField(),
  name: requiredText(),
  level: enumField(AdminUnitLevel),
  parent_code: optionalIdField(),
  notes: notesField(),
});

export const adminUnitRow = adminUnitColumns.transform(
  (r, ctx): Prisma.AdminUnitCreateManyInput => {
    if (r.parent_code === r.admin_unit_code) issue(ctx, "parent_code", "must not be the unit's own code");
    return {
      code: r.admin_unit_code,
      name: r.name,
      level: r.level,
      parentCode: r.parent_code,
      notes: r.notes,
    };
  },
);

// ------------------------------------------------------------------- projects

export const projectColumns = z.object({
  project_id: idField(),
  project_name: requiredText(),
  // Blank until the PM has the official khoroo codes (AdminUnits is empty).
  admin_unit_code: optionalIdField(),
  // A district's or an aimag's code (lib/districts.ts). May be missing from the
  // sheet (OPTIONAL_COLUMNS) or blank: the ID's prefix is used then.
  district_code: optionalText(),
  fiscal_year: yearField(),
  latitude: optionalDecimalField(),
  longitude: optionalDecimalField(),
  location_note: optionalText(),
  tender_search_status: enumFieldOr(SearchStatus, "NOT_SEARCHED"),
  contract_search_status: enumFieldOr(SearchStatus, "NOT_SEARCHED"),
  progress_search_status: enumFieldOr(SearchStatus, "NOT_SEARCHED"),
  source_document_id: optionalIdField(),
  notes: notesField(),
});

export const projectRow = projectColumns.transform((r, ctx): Prisma.ProjectCreateManyInput => {
  const lat = r.latitude;
  const lng = r.longitude;
  // A district's project by its code or its ID's prefix; an aimag's the same way.
  const unit = r.district_code === null ? unitFromProjectId(r.project_id) : getUnit(r.district_code);
  if ((lat === null) !== (lng === null)) {
    issue(ctx, lat === null ? "latitude" : "longitude", "latitude and longitude must be filled in together");
  } else if (lat !== null && lng !== null) {
    const inAimag = unit?.kind === "aimag";
    const b = inAimag ? MONGOLIA_BOUNDS : ULAANBAATAR_BOUNDS;
    if (lat < b.minLat || lat > b.maxLat || lng < b.minLng || lng > b.maxLng) {
      issue(
        ctx,
        "latitude",
        inAimag
          ? `point ${lat}, ${lng} is outside Mongolia; check the numbers and that latitude (41–52) and longitude (87–120) are not swapped`
          : `point ${lat}, ${lng} is outside Ulaanbaatar; check the numbers and that latitude (≈47.9) and longitude (≈106.9) are not swapped`,
      );
    }
    if (r.location_note === null) {
      issue(ctx, "location_note", "is required when latitude/longitude are filled in: say how the point was found");
    }
  }
  const codes = `${DISTRICT_CODES.join(", ")} (a district of Ulaanbaatar) or ${AIMAGS.map((a) => a.code).join(", ")} (an aimag)`;
  const district = unit;
  if (!district) {
    if (r.district_code !== null) {
      issue(ctx, "district_code", `must be one of: ${codes} (got "${r.district_code}")`);
    } else {
      issue(
        ctx,
        "district_code",
        `is blank and project_id does not start with a district or aimag code (e.g. BZD-2026-001, ARK-2026-001); fill in one of: ${codes}`,
      );
    }
  }
  return {
    id: r.project_id,
    slug: r.project_id.toLowerCase(),
    name: r.project_name,
    adminUnitCode: r.admin_unit_code,
    districtCode: district?.code ?? "",
    fiscalYear: r.fiscal_year,
    lat,
    lng,
    locationNote: r.location_note,
    tenderSearchStatus: r.tender_search_status,
    contractSearchStatus: r.contract_search_status,
    progressSearchStatus: r.progress_search_status,
    sourceDocumentId: r.source_document_id,
    notes: r.notes,
  };
});

// ----------------------------------------------------------- source_documents

export const sourceDocumentColumns = z.object({
  source_document_id: idField(),
  url: urlField(),
  archive_url: optionalUrlField(),
  publisher: requiredText(),
  title: requiredText(),
  doc_type: enumField(DocType),
  published_at: optionalDateField(),
  retrieved_at: dateField(),
  source_note: optionalText(),
});

export const sourceDocumentRow = sourceDocumentColumns.transform(
  (r, ctx): Prisma.SourceDocumentCreateManyInput => {
    if (isBefore(r.retrieved_at, r.published_at)) {
      issue(ctx, "retrieved_at", "is earlier than published_at");
    }
    return {
      id: r.source_document_id,
      url: r.url,
      archiveUrl: r.archive_url,
      publisher: r.publisher,
      title: r.title,
      docType: r.doc_type,
      publishedAt: r.published_at,
      retrievedAt: r.retrieved_at,
      note: r.source_note,
    };
  },
);

// --------------------------------------------------------------- budget_lines

export const budgetLineColumns = z.object({
  project_id: idField(),
  kind: enumField(BudgetLineKind),
  amount_scope: enumField(AmountScope),
  budget_level: enumField(BudgetLevel),
  amount: amountField(),
  amount_unit: enumField(AmountUnit),
  original_amount_text: optionalText(),
  resolution_no: requiredText(),
  decided_at: dateField(),
  source_document_id: idField(),
  source_page: pageField(),
  verification_status: enumFieldOr(VerificationStatus, "UNVERIFIED"),
  notes: notesField(),
});

export const budgetLineRow = budgetLineColumns.transform(
  (r, ctx): Prisma.BudgetLineCreateManyInput => ({
    projectId: r.project_id,
    kind: r.kind,
    amountScope: r.amount_scope,
    budgetLevel: r.budget_level,
    amountMnt: convertAmount(ctx, "amount", r.amount, r.amount_unit),
    amountUnit: r.amount_unit,
    amountText: r.amount.raw,
    originalAmountText: r.original_amount_text,
    resolutionNo: r.resolution_no,
    decidedAt: r.decided_at,
    sourceDocumentId: r.source_document_id,
    sourcePage: r.source_page,
    verificationStatus: r.verification_status,
    notes: r.notes,
  }),
);

// -------------------------------------------------------------------- tenders

export const tenderColumns = z.object({
  project_id: idField(),
  tender_id: idField(),
  tender_code: optionalText(),
  invitation_id: optionalText(),
  procuring_entity: requiredText(),
  method: optionalText(),
  budget_amount: optionalAmountField(),
  budget_amount_unit: optionalEnumField(AmountUnit),
  published_at: optionalDateField(),
  bid_deadline_at: optionalDateTimeField(),
  opened_at: optionalDateField(),
  opened_time: optionalTimeField(),
  awarded_at: optionalDateField(),
  award_notice_published_at: optionalDateField(),
  category: optionalText(),
  status: enumFieldOr(TenderStatus, "UNKNOWN"),
  match_method: enumField(MatchMethod),
  verification_status: enumField(VerificationStatus),
  verified_at: optionalDateField(),
  link_note: optionalText(),
  complaint_search_status: enumFieldOr(SearchStatus, "NOT_SEARCHED"),
  deadline_extension_count: optionalIntField(0, MAX_EXTENSIONS),
  documents_amended_at: optionalDateField(),
  evaluation_extended: optionalBooleanField(),
  award_notice_search_status: enumFieldOr(SearchStatus, "NOT_SEARCHED"),
  retender_of: optionalIdField(),
  cancellation_reason_search_status: enumFieldOr(SearchStatus, "NOT_SEARCHED"),
  bid_list_status: enumFieldOr(BidListStatus, "UNKNOWN"),
  reported_bidder_count: optionalIntField(0, MAX_BIDDERS),
  source_document_id: idField(),
  notes: notesField(),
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
  if (r.match_method !== "CODE" && r.link_note === null) {
    issue(
      ctx,
      "link_note",
      `is required when match_method is ${r.match_method}: explain why this tender belongs to the project`,
    );
  }
  if (isBefore(r.opened_at, r.published_at)) {
    issue(ctx, "opened_at", "is earlier than published_at");
  }
  // The evaluation cannot end before the opening, and a notice cannot be
  // published before there is something to announce.
  if (isBefore(r.awarded_at, r.opened_at)) {
    issue(ctx, "awarded_at", "is earlier than opened_at");
  }
  if (isBefore(r.award_notice_published_at, r.awarded_at)) {
    issue(ctx, "award_notice_published_at", "is earlier than awarded_at");
  }
  // "Looked, not found" and a publication date cannot both be true, and a
  // notice marked FOUND is one somebody read: its date belongs in the row.
  if (r.award_notice_search_status === "SEARCHED_NOT_FOUND" && r.award_notice_published_at !== null) {
    issue(ctx, "award_notice_search_status", "is SEARCHED_NOT_FOUND but award_notice_published_at is filled in");
  }
  if (r.award_notice_search_status === "FOUND" && r.award_notice_published_at === null) {
    issue(ctx, "award_notice_published_at", "is required when award_notice_search_status is FOUND: the notice's date");
  }
  // The documents are changed while bids are still being taken.
  if (isBefore(r.documents_amended_at, r.published_at)) {
    issue(ctx, "documents_amended_at", "is earlier than published_at");
  }
  if (isBefore(r.opened_at, r.documents_amended_at)) {
    issue(ctx, "documents_amended_at", "is later than opened_at: the documents cannot change after the opening");
  }
  // A time of day is a time on the opening date, and bids close before
  // they are opened: a deadline after the opening is a typing error.
  if (r.opened_time !== null && r.opened_at === null) {
    issue(ctx, "opened_time", "is filled in but opened_at is blank: it is the time of day on that date");
  }
  if (isBefore(r.bid_deadline_at, r.published_at)) {
    issue(ctx, "bid_deadline_at", "is earlier than published_at");
  }
  if (r.bid_deadline_at !== null && r.opened_at !== null) {
    const openedMinutes = r.opened_time === null ? null : parseClock(r.opened_time);
    // With no time of day, the opening may be at any minute of its date.
    const latestOpening = r.opened_at.getTime() + (openedMinutes ?? 24 * 60 - 1) * 60_000;
    if (r.bid_deadline_at.getTime() > latestOpening) {
      issue(ctx, "bid_deadline_at", "is later than the opening (opened_at, opened_time)");
    }
  }
  // The reason for a cancellation can only be looked for on a cancelled tender.
  if (r.cancellation_reason_search_status !== "NOT_SEARCHED" && r.status !== "CANCELLED") {
    issue(ctx, "cancellation_reason_search_status", `is ${r.cancellation_reason_search_status} but status is ${r.status}; it applies to a CANCELLED tender only`);
  }
  if (r.retender_of === r.tender_id) {
    issue(ctx, "retender_of", "must not be the tender's own ID");
  }
  return {
    id: r.tender_id,
    projectId: r.project_id,
    tenderCode: r.tender_code,
    invitationId: r.invitation_id,
    procuringEntity: r.procuring_entity,
    method: r.method,
    budgetAmountMnt: budget?.mnt ?? null,
    budgetAmountUnit: budget?.unit ?? null,
    budgetAmountText: budget?.text ?? null,
    publishedAt: r.published_at,
    openedAt: r.opened_at,
    awardedAt: r.awarded_at,
    awardNoticePublishedAt: r.award_notice_published_at,
    category: r.category,
    status: r.status,
    matchMethod: r.match_method,
    verificationStatus: r.verification_status,
    verifiedAt: r.verified_at,
    linkNote: r.link_note,
    complaintSearchStatus: r.complaint_search_status,
    deadlineExtensionCount: r.deadline_extension_count,
    documentsAmendedAt: r.documents_amended_at,
    evaluationExtended: r.evaluation_extended,
    awardNoticeSearchStatus: r.award_notice_search_status,
    retenderOfId: r.retender_of,
    bidDeadlineAt: r.bid_deadline_at,
    openedTime: r.opened_time,
    cancellationReasonSearchStatus: r.cancellation_reason_search_status,
    bidListStatus: r.bid_list_status,
    reportedBidderCount: r.reported_bidder_count,
    sourceDocumentId: r.source_document_id,
    notes: r.notes,
  };
});

/**
 * A register number that the row's own document does not give is taken from
 * another document, named in register_source_document_id, and joined to the
 * row by the supplier's name. So the column needs a register to be about,
 * and naming the row's own document there would say nothing.
 */
function registerSource(ctx: z.RefinementCtx, register: string | null, registerSourceId: string | null, ownSourceId: string): void {
  if (registerSourceId === null) return;
  if (register === null) {
    issue(ctx, "register_source_document_id", "is filled in but supplier_register is blank: it names the document the register number was taken from");
  } else if (registerSourceId === ownSourceId) {
    issue(
      ctx,
      "register_source_document_id",
      "is the same document as source_document_id; leave it blank when the row's own document gives the register number",
    );
  }
}

// ----------------------------------------------------------------------- bids

export const bidColumns = z.object({
  tender_id: idField(),
  supplier_register: optionalCompanyRegisterField(),
  register_source_document_id: optionalIdField(),
  supplier_name: requiredText(),
  price: optionalAmountField(),
  price_unit: optionalEnumField(AmountUnit),
  evaluation_status: enumFieldOr(EvaluationStatus, "UNKNOWN"),
  is_winner: booleanField(),
  comment: optionalText(),
  source_document_id: idField(),
  notes: notesField(),
});

export const bidRow = bidColumns.transform((r, ctx): Prisma.BidCreateManyInput => {
  const price = optionalAmountPair(ctx, "price", "price_unit", r.price, r.price_unit);
  if (r.is_winner && r.evaluation_status !== "VALID") {
    issue(ctx, "is_winner", `a winning bid must have evaluation_status VALID (got ${r.evaluation_status})`);
  }
  registerSource(ctx, r.supplier_register, r.register_source_document_id, r.source_document_id);
  return {
    tenderId: r.tender_id,
    supplierRegister: r.supplier_register,
    registerSourceDocumentId: r.register_source_document_id,
    supplierName: r.supplier_name,
    priceMnt: price?.mnt ?? null,
    priceUnit: price?.unit ?? null,
    priceText: price?.text ?? null,
    evaluationStatus: r.evaluation_status,
    isWinner: r.is_winner,
    comment: r.comment,
    sourceDocumentId: r.source_document_id,
    notes: r.notes,
  };
});

// ------------------------------------------------------------------ contracts

export const contractColumns = z.object({
  project_id: idField(),
  tender_id: optionalIdField(),
  supplier_register: optionalCompanyRegisterField(),
  register_source_document_id: optionalIdField(),
  supplier_name: requiredText(),
  contract_amount: amountField(),
  contract_amount_unit: enumField(AmountUnit),
  signed_at: optionalDateField(),
  start_date: optionalDateField(),
  end_date: optionalDateField(),
  extended_end_date: optionalDateField(),
  extension_count: optionalIntField(0, MAX_EXTENSIONS),
  supplier_changed: optionalBooleanField(),
  supplier_founded_at: optionalDateField(),
  amendment_source_document_id: optionalIdField(),
  amendment_source_page: pageField(),
  handed_over_at: optionalDateField(),
  handover_source_document_id: optionalIdField(),
  handover_source_page: pageField(),
  handover_search_status: enumFieldOr(SearchStatus, "NOT_SEARCHED"),
  source_document_id: idField(),
  source_page: pageField(),
  verification_status: enumFieldOr(VerificationStatus, "UNVERIFIED"),
  notes: notesField(),
});

export const contractRow = contractColumns.transform((r, ctx): Prisma.ContractCreateManyInput => {
  if (isBefore(r.end_date, r.start_date)) issue(ctx, "end_date", "is earlier than start_date");
  if (r.extended_end_date !== null) {
    if (r.end_date === null) {
      issue(ctx, "end_date", "is required when extended_end_date is filled in (the original end date)");
    } else if (r.extended_end_date.getTime() <= r.end_date.getTime()) {
      issue(ctx, "extended_end_date", "must be later than end_date");
    }
  }
  evidenceGroup(
    ctx,
    { column: "extended_end_date", value: r.extended_end_date },
    { column: "amendment_source_document_id", value: r.amendment_source_document_id },
    { column: "amendment_source_page", value: r.amendment_source_page },
    "extension",
  );
  evidenceGroup(
    ctx,
    { column: "handed_over_at", value: r.handed_over_at },
    { column: "handover_source_document_id", value: r.handover_source_document_id },
    { column: "handover_source_page", value: r.handover_source_page },
    "handover",
  );
  registerSource(ctx, r.supplier_register, r.register_source_document_id, r.source_document_id);
  // "Looked for, not found" and a handover date cannot both be true.
  if (r.handover_search_status === "SEARCHED_NOT_FOUND" && r.handed_over_at !== null) {
    issue(ctx, "handover_search_status", "is SEARCHED_NOT_FOUND but handed_over_at is filled in");
  }
  if (r.handover_search_status === "FOUND" && r.handed_over_at === null) {
    issue(ctx, "handed_over_at", "is required when handover_search_status is FOUND: the date on the handover act");
  }
  // The count and the extended end date are two halves of one fact.
  if (r.extension_count === 0 && r.extended_end_date !== null) {
    issue(ctx, "extension_count", "is 0 but extended_end_date is filled in");
  }
  if (r.extension_count !== null && r.extension_count > 0 && r.extended_end_date === null) {
    issue(ctx, "extended_end_date", "is required when extension_count is above 0: the latest end date");
  }
  // A change of supplier is a claim about a named company; say where it is written.
  if (r.supplier_changed === true && r.notes === null) {
    issue(ctx, "notes", "is required when supplier_changed is TRUE: name the document that shows the change and the earlier supplier");
  }
  // A founding date is the registry's record of one company, found by its number.
  if (r.supplier_founded_at !== null && r.supplier_register === null) {
    issue(ctx, "supplier_founded_at", "is filled in but supplier_register is blank: a founding date is only recorded for a company identified by its register number");
  }
  if (isBefore(r.signed_at, r.supplier_founded_at)) {
    issue(ctx, "supplier_founded_at", "is later than signed_at");
  }
  return {
    projectId: r.project_id,
    tenderId: r.tender_id,
    supplierRegister: r.supplier_register,
    registerSourceDocumentId: r.register_source_document_id,
    supplierName: r.supplier_name,
    amountMnt: convertAmount(ctx, "contract_amount", r.contract_amount, r.contract_amount_unit),
    amountUnit: r.contract_amount_unit,
    amountText: r.contract_amount.raw,
    signedAt: r.signed_at,
    startDate: r.start_date,
    endDate: r.end_date,
    extendedEndDate: r.extended_end_date,
    extensionCount: r.extension_count,
    supplierChanged: r.supplier_changed,
    supplierFoundedAt: r.supplier_founded_at,
    amendmentSourceDocumentId: r.amendment_source_document_id,
    amendmentSourcePage: r.amendment_source_page,
    handedOverAt: r.handed_over_at,
    handoverSearchStatus: r.handover_search_status,
    handoverSourceDocumentId: r.handover_source_document_id,
    handoverSourcePage: r.handover_source_page,
    sourceDocumentId: r.source_document_id,
    sourcePage: r.source_page,
    verificationStatus: r.verification_status,
    notes: r.notes,
  };
});

// ----------------------------------------------------------- progress_reports

export const progressReportColumns = z.object({
  project_id: idField(),
  report_date: dateField(),
  percent: percentField(),
  paid_amount: optionalAmountField(),
  paid_amount_unit: optionalEnumField(AmountUnit),
  year_budget_amount: optionalAmountField(),
  year_budget_amount_unit: optionalEnumField(AmountUnit),
  note: optionalText(),
  source_document_id: idField(),
  source_page: pageField(),
  verification_status: enumFieldOr(VerificationStatus, "UNVERIFIED"),
  notes: notesField(),
});

export const progressReportRow = progressReportColumns.transform(
  (r, ctx): Prisma.ProgressReportCreateManyInput => {
    const paid = optionalAmountPair(ctx, "paid_amount", "paid_amount_unit", r.paid_amount, r.paid_amount_unit);
    const yearBudget = optionalAmountPair(
      ctx,
      "year_budget_amount",
      "year_budget_amount_unit",
      r.year_budget_amount,
      r.year_budget_amount_unit,
    );
    // Paying more than the year's budget is possible in the data we read, so
    // it is not an import error; E1.3 reports it as a signal instead.
    if (paid !== null && yearBudget === null) {
      issue(ctx, "year_budget_amount", "is required when paid_amount is filled in: the percent needs its denominator");
    }
    return {
      projectId: r.project_id,
      reportDate: r.report_date,
      percent: r.percent,
      paidAmountMnt: paid?.mnt ?? null,
      paidAmountUnit: paid?.unit ?? null,
      paidAmountText: paid?.text ?? null,
      yearBudgetAmountMnt: yearBudget?.mnt ?? null,
      yearBudgetAmountUnit: yearBudget?.unit ?? null,
      yearBudgetAmountText: yearBudget?.text ?? null,
      note: r.note,
      sourceDocumentId: r.source_document_id,
      sourcePage: r.source_page,
      verificationStatus: r.verification_status,
      notes: r.notes,
    };
  },
);

// ------------------------------------------------------------------- registry

// ------------------------------------------------- complaints and blacklist

export const complaintColumns = z.object({
  tender_id: idField(),
  filed_at: dateField(),
  resolved_at: optionalDateField(),
  outcome: enumFieldOr(ComplaintOutcome, "UNKNOWN"),
  source_document_id: idField(),
  source_page: pageField(),
  notes: notesField(),
});

export const complaintRow = complaintColumns.transform((r, ctx): Prisma.ComplaintCreateManyInput => {
  if (isBefore(r.resolved_at, r.filed_at)) {
    issue(ctx, "resolved_at", "is earlier than filed_at");
  }
  // An outcome is a decision; a complaint still open cannot have one.
  if (r.resolved_at === null && r.outcome !== "UNKNOWN") {
    issue(ctx, "outcome", "is filled in but resolved_at is blank: an unresolved complaint has no outcome yet");
  }
  return {
    tenderId: r.tender_id,
    filedAt: r.filed_at,
    resolvedAt: r.resolved_at,
    outcome: r.outcome,
    sourceDocumentId: r.source_document_id,
    sourcePage: r.source_page,
    notes: r.notes,
  };
});

export const blacklistColumns = z.object({
  supplier_register: companyRegisterField(),
  supplier_name: requiredText(),
  starts_at: dateField(),
  ends_at: optionalDateField(),
  reason: optionalText(),
  source_document_id: idField(),
  source_page: pageField(),
  notes: notesField(),
});

export const blacklistRow = blacklistColumns.transform((r, ctx): Prisma.BlacklistEntryCreateManyInput => {
  if (isBefore(r.ends_at, r.starts_at)) {
    issue(ctx, "ends_at", "is earlier than starts_at");
  }
  return {
    supplierRegister: r.supplier_register,
    supplierName: r.supplier_name,
    startsAt: r.starts_at,
    endsAt: r.ends_at,
    reason: r.reason,
    sourceDocumentId: r.source_document_id,
    sourcePage: r.source_page,
    notes: r.notes,
  };
});

export const ROW_SCHEMAS = {
  admin_units: adminUnitRow,
  source_documents: sourceDocumentRow,
  projects: projectRow,
  budget_lines: budgetLineRow,
  tenders: tenderRow,
  bids: bidRow,
  contracts: contractRow,
  progress_reports: progressReportRow,
  complaints: complaintRow,
  blacklist: blacklistRow,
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
  complaints: Object.keys(complaintColumns.shape),
  blacklist: Object.keys(blacklistColumns.shape),
};

/**
 * Columns a sheet may not have yet. A missing one reads as blank in every
 * row; all other columns must be on row 5.
 */
export const OPTIONAL_COLUMNS: Partial<Record<TableName, readonly string[]>> = {
  projects: ["district_code"],
  bids: ["register_source_document_id"],
  contracts: ["register_source_document_id", "extension_count", "supplier_changed", "supplier_founded_at", "handover_search_status"],
  tenders: [
    "awarded_at",
    "award_notice_published_at",
    "category",
    "complaint_search_status",
    "deadline_extension_count",
    "documents_amended_at",
    "evaluation_extended",
    "award_notice_search_status",
    "retender_of",
    "bid_deadline_at",
    "opened_time",
    "cancellation_reason_search_status",
  ],
  progress_reports: ["paid_amount", "paid_amount_unit", "year_budget_amount", "year_budget_amount_unit"],
};

export type RowOutput<T extends TableName> = z.output<(typeof ROW_SCHEMAS)[T]>;
