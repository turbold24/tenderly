-- The "what's new" list: what each import changed compared with the data it
-- replaced. Imports only add rows here; nothing existing is touched.

-- CreateEnum
CREATE TYPE "ChangeKind" AS ENUM ('PROJECT_ADDED', 'PROJECT_REMOVED', 'BUDGET_LINE_ADDED', 'TENDER_ADDED', 'CONTRACT_ADDED', 'CONTRACT_HANDED_OVER', 'PROGRESS_REPORT_ADDED', 'SIGNAL_FIRED', 'SIGNAL_CLEARED');

-- CreateTable
CREATE TABLE "ImportChange" (
    "id" SERIAL NOT NULL,
    "importedAt" TIMESTAMP(3) NOT NULL,
    "asOfDate" DATE NOT NULL,
    "kind" "ChangeKind" NOT NULL,
    "projectId" TEXT NOT NULL,
    "projectName" TEXT NOT NULL,
    "districtCode" TEXT NOT NULL,
    "ref" TEXT,
    "amountMnt" BIGINT,

    CONSTRAINT "ImportChange_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ImportChange_importedAt_idx" ON "ImportChange"("importedAt");

-- CreateIndex
CREATE INDEX "ImportChange_districtCode_idx" ON "ImportChange"("districtCode");
