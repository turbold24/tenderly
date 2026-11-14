-- DropForeignKey
ALTER TABLE "Project" DROP CONSTRAINT "Project_adminUnitCode_fkey";

-- AlterTable
ALTER TABLE "Bid" ALTER COLUMN "supplierRegister" DROP NOT NULL;

-- AlterTable
ALTER TABLE "Contract" ALTER COLUMN "supplierRegister" DROP NOT NULL;

-- AlterTable
ALTER TABLE "Project" ALTER COLUMN "adminUnitCode" DROP NOT NULL;

-- AddForeignKey
ALTER TABLE "Project" ADD CONSTRAINT "Project_adminUnitCode_fkey" FOREIGN KEY ("adminUnitCode") REFERENCES "AdminUnit"("code") ON DELETE SET NULL ON UPDATE CASCADE;
