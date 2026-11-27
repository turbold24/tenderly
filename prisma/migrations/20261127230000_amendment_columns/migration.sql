-- More columns the sheet may not have yet (OPTIONAL_COLUMNS in
-- src/lib/import/schemas.ts). Every one reads as "not known" until filled in.
ALTER TABLE "Tender" ADD COLUMN "deadlineExtensionCount" INTEGER;
ALTER TABLE "Tender" ADD COLUMN "documentsAmendedAt" DATE;
ALTER TABLE "Tender" ADD COLUMN "evaluationExtended" BOOLEAN;
ALTER TABLE "Tender" ADD COLUMN "awardNoticeSearchStatus" "SearchStatus" NOT NULL DEFAULT 'NOT_SEARCHED';
ALTER TABLE "Tender" ADD COLUMN "retenderOfId" TEXT;

ALTER TABLE "Contract" ADD COLUMN "extensionCount" INTEGER;
ALTER TABLE "Contract" ADD COLUMN "supplierChanged" BOOLEAN;
ALTER TABLE "Contract" ADD COLUMN "supplierFoundedAt" DATE;
