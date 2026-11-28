-- Reports readers send about a project through the site. Adds only; no
-- foreign key to "Project", because an import deletes and recreates projects.
CREATE TYPE "CitizenReportStatus" AS ENUM ('NEW', 'REVIEWED', 'REJECTED');

CREATE TABLE "CitizenReport" (
    "id" SERIAL NOT NULL,
    "projectId" TEXT NOT NULL,
    "issue" TEXT NOT NULL,
    "text" TEXT,
    "status" "CitizenReportStatus" NOT NULL DEFAULT 'NEW',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "senderDay" TEXT NOT NULL,
    CONSTRAINT "CitizenReport_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "CitizenReport_projectId_status_idx" ON "CitizenReport"("projectId", "status");
CREATE INDEX "CitizenReport_senderDay_idx" ON "CitizenReport"("senderDay");
