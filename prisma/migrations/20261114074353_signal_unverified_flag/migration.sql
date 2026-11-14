-- AlterTable
ALTER TABLE "Signal" ADD COLUMN     "basedOnUnverified" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "unverifiedSourceIds" TEXT[] DEFAULT ARRAY[]::TEXT[];
