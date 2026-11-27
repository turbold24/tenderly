-- A project's risk index each time an import found it different from the
-- last one recorded. Like ImportChange, an import never clears it, and it
-- has no foreign key: the Project rows are replaced on every import.
CREATE TABLE "ProjectRiskIndexHistory" (
    "id" SERIAL NOT NULL,
    "projectId" TEXT NOT NULL,
    "asOfDate" DATE NOT NULL,
    "value" DOUBLE PRECISION,
    "level" TEXT,
    "coverage" DOUBLE PRECISION NOT NULL,
    "coveredCount" INTEGER NOT NULL,
    "liveCount" INTEGER NOT NULL,
    "fingerprint" TEXT NOT NULL,
    "computedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ProjectRiskIndexHistory_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ProjectRiskIndexHistory_projectId_computedAt_idx" ON "ProjectRiskIndexHistory"("projectId", "computedAt");
