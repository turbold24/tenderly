-- A supplier's register number that the bid's or contract's own document does
-- not give is taken from another document (a state-registry record) and joined
-- to the row by the supplier's name. This column names that document, so the
-- site can say where the number comes from. NULL: the row's own document gives
-- the register, or there is none.
ALTER TABLE "Bid" ADD COLUMN "registerSourceDocumentId" TEXT;
ALTER TABLE "Contract" ADD COLUMN "registerSourceDocumentId" TEXT;

-- AddForeignKey
ALTER TABLE "Bid" ADD CONSTRAINT "Bid_registerSourceDocumentId_fkey" FOREIGN KEY ("registerSourceDocumentId") REFERENCES "SourceDocument"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Contract" ADD CONSTRAINT "Contract_registerSourceDocumentId_fkey" FOREIGN KEY ("registerSourceDocumentId") REFERENCES "SourceDocument"("id") ON DELETE SET NULL ON UPDATE CASCADE;
