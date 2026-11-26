-- Every project belongs to one Ulaanbaatar district (src/lib/districts.ts).
-- Existing rows take the first part of their ID (BZD-2026-001 → BZD); the
-- next import sets the column from the sheet for every row.
ALTER TABLE "Project" ADD COLUMN "districtCode" TEXT;

UPDATE "Project" SET "districtCode" = upper(split_part("id", '-', 1));

ALTER TABLE "Project" ALTER COLUMN "districtCode" SET NOT NULL;

-- CreateIndex
CREATE INDEX "Project_districtCode_idx" ON "Project"("districtCode");
