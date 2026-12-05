-- AlterTable
ALTER TABLE "DocDraft" ADD COLUMN     "supplyOfferId" TEXT,
ADD COLUMN     "customerLeadId" TEXT,
ADD COLUMN     "linkedSnapshot" TEXT;

-- CreateIndex
CREATE INDEX "DocDraft_supplyOfferId_idx" ON "DocDraft"("supplyOfferId");

-- CreateIndex
CREATE INDEX "DocDraft_customerLeadId_idx" ON "DocDraft"("customerLeadId");

-- AddForeignKey
ALTER TABLE "DocDraft" ADD CONSTRAINT "DocDraft_supplyOfferId_fkey" FOREIGN KEY ("supplyOfferId") REFERENCES "SupplyOffer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocDraft" ADD CONSTRAINT "DocDraft_customerLeadId_fkey" FOREIGN KEY ("customerLeadId") REFERENCES "CustomerLead"("id") ON DELETE SET NULL ON UPDATE CASCADE;
