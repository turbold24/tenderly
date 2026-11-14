-- CreateEnum
CREATE TYPE "AdminUnitLevel" AS ENUM ('DISTRICT', 'KHOROO');

-- CreateEnum
CREATE TYPE "DocType" AS ENUM ('BUDGET_RESOLUTION', 'TENDER_NOTICE', 'TENDER_RESULT', 'CONTRACT', 'PROGRESS_REPORT', 'OTHER');

-- CreateEnum
CREATE TYPE "AmountUnit" AS ENUM ('MNT', 'THOUSAND_MNT', 'MILLION_MNT');

-- CreateEnum
CREATE TYPE "BudgetLineKind" AS ENUM ('APPROVED', 'AMENDED');

-- CreateEnum
CREATE TYPE "AmountScope" AS ENUM ('TOTAL_COST', 'YEAR_ALLOCATION');

-- CreateEnum
CREATE TYPE "BudgetLevel" AS ENUM ('DISTRICT', 'CAPITAL', 'STATE');

-- CreateEnum
CREATE TYPE "TenderStatus" AS ENUM ('OPEN', 'AWARDED', 'CANCELLED', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "MatchMethod" AS ENUM ('CODE', 'NAME', 'MANUAL');

-- CreateEnum
CREATE TYPE "VerificationStatus" AS ENUM ('VERIFIED', 'UNVERIFIED', 'REJECTED');

-- CreateEnum
CREATE TYPE "BidListStatus" AS ENUM ('COMPLETE', 'PARTIAL', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "EvaluationStatus" AS ENUM ('VALID', 'ELIMINATED', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "SearchStatus" AS ENUM ('NOT_SEARCHED', 'SEARCHED_NOT_FOUND', 'FOUND');

-- CreateEnum
CREATE TYPE "SignalCategory" AS ENUM ('DATA_GAP', 'ATTENTION');

-- CreateEnum
CREATE TYPE "SignalStatus" AS ENUM ('FIRED', 'NOT_FIRED', 'NOT_COMPUTABLE');

-- CreateTable
CREATE TABLE "AdminUnit" (
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "level" "AdminUnitLevel" NOT NULL,
    "parentCode" TEXT,
    "notes" TEXT,

    CONSTRAINT "AdminUnit_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "SourceDocument" (
    "id" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "archiveUrl" TEXT,
    "publisher" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "docType" "DocType" NOT NULL,
    "publishedAt" DATE,
    "retrievedAt" DATE NOT NULL,
    "note" TEXT,
    "filePath" TEXT,
    "sha256" TEXT,

    CONSTRAINT "SourceDocument_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Project" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "adminUnitCode" TEXT NOT NULL,
    "fiscalYear" INTEGER NOT NULL,
    "lat" DOUBLE PRECISION,
    "lng" DOUBLE PRECISION,
    "locationNote" TEXT,
    "tenderSearchStatus" "SearchStatus" NOT NULL,
    "contractSearchStatus" "SearchStatus" NOT NULL,
    "progressSearchStatus" "SearchStatus" NOT NULL,
    "sourceDocumentId" TEXT,
    "notes" TEXT,

    CONSTRAINT "Project_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BudgetLine" (
    "id" SERIAL NOT NULL,
    "projectId" TEXT NOT NULL,
    "kind" "BudgetLineKind" NOT NULL,
    "amountScope" "AmountScope" NOT NULL,
    "budgetLevel" "BudgetLevel" NOT NULL,
    "amountMnt" BIGINT NOT NULL,
    "amountUnit" "AmountUnit" NOT NULL,
    "amountText" TEXT NOT NULL,
    "originalAmountText" TEXT,
    "resolutionNo" TEXT NOT NULL,
    "decidedAt" DATE NOT NULL,
    "sourceDocumentId" TEXT NOT NULL,
    "sourcePage" TEXT,
    "verificationStatus" "VerificationStatus" NOT NULL,
    "notes" TEXT,

    CONSTRAINT "BudgetLine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Tender" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "tenderCode" TEXT,
    "invitationId" TEXT,
    "procuringEntity" TEXT NOT NULL,
    "method" TEXT,
    "budgetAmountMnt" BIGINT,
    "budgetAmountUnit" "AmountUnit",
    "budgetAmountText" TEXT,
    "publishedAt" DATE,
    "openedAt" DATE,
    "status" "TenderStatus" NOT NULL,
    "matchMethod" "MatchMethod" NOT NULL,
    "verificationStatus" "VerificationStatus" NOT NULL,
    "verifiedAt" DATE,
    "linkNote" TEXT,
    "bidListStatus" "BidListStatus" NOT NULL,
    "reportedBidderCount" INTEGER,
    "sourceDocumentId" TEXT NOT NULL,
    "notes" TEXT,

    CONSTRAINT "Tender_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Bid" (
    "id" SERIAL NOT NULL,
    "tenderId" TEXT NOT NULL,
    "supplierRegister" TEXT NOT NULL,
    "supplierName" TEXT NOT NULL,
    "priceMnt" BIGINT,
    "priceUnit" "AmountUnit",
    "priceText" TEXT,
    "evaluationStatus" "EvaluationStatus" NOT NULL,
    "isWinner" BOOLEAN NOT NULL,
    "comment" TEXT,
    "sourceDocumentId" TEXT NOT NULL,
    "notes" TEXT,

    CONSTRAINT "Bid_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Contract" (
    "id" SERIAL NOT NULL,
    "projectId" TEXT NOT NULL,
    "tenderId" TEXT,
    "supplierRegister" TEXT NOT NULL,
    "supplierName" TEXT NOT NULL,
    "amountMnt" BIGINT NOT NULL,
    "amountUnit" "AmountUnit" NOT NULL,
    "amountText" TEXT NOT NULL,
    "signedAt" DATE,
    "startDate" DATE,
    "endDate" DATE,
    "extendedEndDate" DATE,
    "amendmentSourceDocumentId" TEXT,
    "amendmentSourcePage" TEXT,
    "handedOverAt" DATE,
    "handoverSourceDocumentId" TEXT,
    "handoverSourcePage" TEXT,
    "sourceDocumentId" TEXT NOT NULL,
    "sourcePage" TEXT,
    "verificationStatus" "VerificationStatus" NOT NULL,
    "notes" TEXT,

    CONSTRAINT "Contract_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProgressReport" (
    "id" SERIAL NOT NULL,
    "projectId" TEXT NOT NULL,
    "reportDate" DATE NOT NULL,
    "percent" DOUBLE PRECISION NOT NULL,
    "note" TEXT,
    "sourceDocumentId" TEXT NOT NULL,
    "sourcePage" TEXT,
    "verificationStatus" "VerificationStatus" NOT NULL,
    "notes" TEXT,

    CONSTRAINT "ProgressReport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Signal" (
    "id" SERIAL NOT NULL,
    "projectId" TEXT NOT NULL,
    "ruleId" TEXT NOT NULL,
    "ruleVersion" INTEGER NOT NULL,
    "category" "SignalCategory" NOT NULL,
    "status" "SignalStatus" NOT NULL,
    "inputs" JSONB NOT NULL,
    "computedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Signal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ImportRun" (
    "id" SERIAL NOT NULL,
    "ranAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "asOfDate" DATE NOT NULL,
    "sourceDir" TEXT NOT NULL,

    CONSTRAINT "ImportRun_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Project_slug_key" ON "Project"("slug");

-- CreateIndex
CREATE INDEX "Project_adminUnitCode_idx" ON "Project"("adminUnitCode");

-- CreateIndex
CREATE INDEX "BudgetLine_projectId_idx" ON "BudgetLine"("projectId");

-- CreateIndex
CREATE INDEX "Tender_projectId_idx" ON "Tender"("projectId");

-- CreateIndex
CREATE UNIQUE INDEX "Bid_tenderId_supplierRegister_key" ON "Bid"("tenderId", "supplierRegister");

-- CreateIndex
CREATE INDEX "Contract_projectId_idx" ON "Contract"("projectId");

-- CreateIndex
CREATE INDEX "Contract_tenderId_idx" ON "Contract"("tenderId");

-- CreateIndex
CREATE INDEX "ProgressReport_projectId_reportDate_idx" ON "ProgressReport"("projectId", "reportDate");

-- CreateIndex
CREATE UNIQUE INDEX "Signal_projectId_ruleId_key" ON "Signal"("projectId", "ruleId");

-- AddForeignKey
ALTER TABLE "AdminUnit" ADD CONSTRAINT "AdminUnit_parentCode_fkey" FOREIGN KEY ("parentCode") REFERENCES "AdminUnit"("code") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Project" ADD CONSTRAINT "Project_adminUnitCode_fkey" FOREIGN KEY ("adminUnitCode") REFERENCES "AdminUnit"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Project" ADD CONSTRAINT "Project_sourceDocumentId_fkey" FOREIGN KEY ("sourceDocumentId") REFERENCES "SourceDocument"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BudgetLine" ADD CONSTRAINT "BudgetLine_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BudgetLine" ADD CONSTRAINT "BudgetLine_sourceDocumentId_fkey" FOREIGN KEY ("sourceDocumentId") REFERENCES "SourceDocument"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Tender" ADD CONSTRAINT "Tender_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Tender" ADD CONSTRAINT "Tender_sourceDocumentId_fkey" FOREIGN KEY ("sourceDocumentId") REFERENCES "SourceDocument"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Bid" ADD CONSTRAINT "Bid_tenderId_fkey" FOREIGN KEY ("tenderId") REFERENCES "Tender"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Bid" ADD CONSTRAINT "Bid_sourceDocumentId_fkey" FOREIGN KEY ("sourceDocumentId") REFERENCES "SourceDocument"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Contract" ADD CONSTRAINT "Contract_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Contract" ADD CONSTRAINT "Contract_tenderId_fkey" FOREIGN KEY ("tenderId") REFERENCES "Tender"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Contract" ADD CONSTRAINT "Contract_sourceDocumentId_fkey" FOREIGN KEY ("sourceDocumentId") REFERENCES "SourceDocument"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Contract" ADD CONSTRAINT "Contract_amendmentSourceDocumentId_fkey" FOREIGN KEY ("amendmentSourceDocumentId") REFERENCES "SourceDocument"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Contract" ADD CONSTRAINT "Contract_handoverSourceDocumentId_fkey" FOREIGN KEY ("handoverSourceDocumentId") REFERENCES "SourceDocument"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProgressReport" ADD CONSTRAINT "ProgressReport_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProgressReport" ADD CONSTRAINT "ProgressReport_sourceDocumentId_fkey" FOREIGN KEY ("sourceDocumentId") REFERENCES "SourceDocument"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Signal" ADD CONSTRAINT "Signal_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
