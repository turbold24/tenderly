-- Each project's risk index as the import computed it, so the next import
-- can tell whether the level changed, and the "what's new" entry for it.
ALTER TYPE "ChangeKind" ADD VALUE 'RISK_LEVEL_CHANGED';

CREATE TABLE "ProjectRiskIndex" (
    "projectId" TEXT NOT NULL,
    "value" DOUBLE PRECISION,
    "level" TEXT,
    "coverage" DOUBLE PRECISION NOT NULL,
    "coveredCount" INTEGER NOT NULL,
    "liveCount" INTEGER NOT NULL,
    "liftedByCritical" BOOLEAN NOT NULL,
    "fingerprint" TEXT NOT NULL,
    "computedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ProjectRiskIndex_pkey" PRIMARY KEY ("projectId")
);
ALTER TABLE "ProjectRiskIndex" ADD CONSTRAINT "ProjectRiskIndex_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
