-- Columns the sheet may not have yet (OPTIONAL_COLUMNS in src/lib/import/schemas.ts):
-- every one is nullable and reads as blank until the team fills it in.
ALTER TABLE "Tender" ADD COLUMN "awardedAt" DATE;
ALTER TABLE "Tender" ADD COLUMN "awardNoticePublishedAt" DATE;
ALTER TABLE "Tender" ADD COLUMN "category" TEXT;

ALTER TABLE "ProgressReport" ADD COLUMN "paidAmountMnt" BIGINT;
ALTER TABLE "ProgressReport" ADD COLUMN "paidAmountUnit" "AmountUnit";
ALTER TABLE "ProgressReport" ADD COLUMN "paidAmountText" TEXT;
ALTER TABLE "ProgressReport" ADD COLUMN "yearBudgetAmountMnt" BIGINT;
ALTER TABLE "ProgressReport" ADD COLUMN "yearBudgetAmountUnit" "AmountUnit";
ALTER TABLE "ProgressReport" ADD COLUMN "yearBudgetAmountText" TEXT;
