-- Two tabs the sheet may not have yet (OPTIONAL_TABLES in src/lib/import/tables.ts)
-- and the per-tender marker that says whether the complaints register was checked.
CREATE TYPE "ComplaintOutcome" AS ENUM ('UPHELD', 'DISMISSED', 'WITHDRAWN', 'UNKNOWN');

ALTER TABLE "Tender" ADD COLUMN "complaintSearchStatus" "SearchStatus" NOT NULL DEFAULT 'NOT_SEARCHED';

CREATE TABLE "Complaint" (
    "id" SERIAL NOT NULL,
    "tenderId" TEXT NOT NULL,
    "filedAt" DATE NOT NULL,
    "resolvedAt" DATE,
    "outcome" "ComplaintOutcome" NOT NULL,
    "sourceDocumentId" TEXT NOT NULL,
    "sourcePage" TEXT,
    "notes" TEXT,
    CONSTRAINT "Complaint_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "Complaint_tenderId_idx" ON "Complaint"("tenderId");
ALTER TABLE "Complaint" ADD CONSTRAINT "Complaint_tenderId_fkey" FOREIGN KEY ("tenderId") REFERENCES "Tender"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Complaint" ADD CONSTRAINT "Complaint_sourceDocumentId_fkey" FOREIGN KEY ("sourceDocumentId") REFERENCES "SourceDocument"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "BlacklistEntry" (
    "id" SERIAL NOT NULL,
    "supplierRegister" TEXT NOT NULL,
    "supplierName" TEXT NOT NULL,
    "startsAt" DATE NOT NULL,
    "endsAt" DATE,
    "reason" TEXT,
    "sourceDocumentId" TEXT NOT NULL,
    "sourcePage" TEXT,
    "notes" TEXT,
    CONSTRAINT "BlacklistEntry_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "BlacklistEntry_supplierRegister_idx" ON "BlacklistEntry"("supplierRegister");
ALTER TABLE "BlacklistEntry" ADD CONSTRAINT "BlacklistEntry_sourceDocumentId_fkey" FOREIGN KEY ("sourceDocumentId") REFERENCES "SourceDocument"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
