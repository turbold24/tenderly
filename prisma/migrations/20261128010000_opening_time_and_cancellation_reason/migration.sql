-- Three more columns the sheet may not have yet (OPTIONAL_COLUMNS in
-- src/lib/import/schemas.ts), for indicators A3.1 and C1.2.
ALTER TABLE "Tender" ADD COLUMN "bidDeadlineAt" TIMESTAMP(3);
ALTER TABLE "Tender" ADD COLUMN "openedTime" TEXT;
ALTER TABLE "Tender" ADD COLUMN "cancellationReasonSearchStatus" "SearchStatus" NOT NULL DEFAULT 'NOT_SEARCHED';
