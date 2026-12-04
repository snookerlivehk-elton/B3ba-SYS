-- AlterEnum
ALTER TYPE "AttachmentKind" ADD VALUE 'SPEC';

-- AlterEnum
ALTER TYPE "TimelineEventType" ADD VALUE 'SPEC_TEXT_CONFIRM';

-- AlterTable
ALTER TABLE "TradingAttachment" ADD COLUMN "displayTitle" TEXT;

-- CreateTable
CREATE TABLE "AttachmentTextVersion" (
    "id" TEXT NOT NULL,
    "subjectType" TEXT NOT NULL,
    "supplyOfferId" TEXT,
    "customerLeadId" TEXT,
    "status" "ContractTextStatus" NOT NULL DEFAULT 'DRAFT',
    "bodyText" TEXT NOT NULL,
    "structuredRows" JSONB,
    "ocrRaw" TEXT,
    "aiProofreadMeta" JSONB,
    "sourceAttachmentId" TEXT,
    "confirmedAt" TIMESTAMP(3),
    "confirmedById" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AttachmentTextVersion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AttachmentTextVersion_supplyOfferId_status_idx" ON "AttachmentTextVersion"("supplyOfferId", "status");

-- CreateIndex
CREATE INDEX "AttachmentTextVersion_customerLeadId_status_idx" ON "AttachmentTextVersion"("customerLeadId", "status");

-- CreateIndex
CREATE INDEX "AttachmentTextVersion_sourceAttachmentId_status_idx" ON "AttachmentTextVersion"("sourceAttachmentId", "status");

-- CreateIndex
CREATE INDEX "AttachmentTextVersion_createdById_idx" ON "AttachmentTextVersion"("createdById");

-- AddForeignKey
ALTER TABLE "AttachmentTextVersion" ADD CONSTRAINT "AttachmentTextVersion_supplyOfferId_fkey" FOREIGN KEY ("supplyOfferId") REFERENCES "SupplyOffer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AttachmentTextVersion" ADD CONSTRAINT "AttachmentTextVersion_customerLeadId_fkey" FOREIGN KEY ("customerLeadId") REFERENCES "CustomerLead"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AttachmentTextVersion" ADD CONSTRAINT "AttachmentTextVersion_sourceAttachmentId_fkey" FOREIGN KEY ("sourceAttachmentId") REFERENCES "TradingAttachment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AttachmentTextVersion" ADD CONSTRAINT "AttachmentTextVersion_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AttachmentTextVersion" ADD CONSTRAINT "AttachmentTextVersion_confirmedById_fkey" FOREIGN KEY ("confirmedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
