-- The core risk index (src/lib/signals/core.ts). Both statements only add.
-- "notApplicable" marks a signal whose step of the trail does not exist for
-- the project (the workbook's Х); "handoverSearchStatus" is one more column
-- the sheet may not have yet (OPTIONAL_COLUMNS in src/lib/import/schemas.ts).
ALTER TABLE "Signal" ADD COLUMN "notApplicable" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Contract" ADD COLUMN "handoverSearchStatus" "SearchStatus" NOT NULL DEFAULT 'NOT_SEARCHED';
