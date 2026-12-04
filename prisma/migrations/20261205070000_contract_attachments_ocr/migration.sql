-- CreateEnum
CREATE TYPE "AttachmentKind" AS ENUM ('ORIGINAL', 'SIGNED', 'OTHER');

-- CreateEnum
CREATE TYPE "ContractTextRole" AS ENUM ('ORIGINAL', 'SIGNED');

-- CreateEnum
CREATE TYPE "ContractTextStatus" AS ENUM ('DRAFT', 'CONFIRMED', 'SUPERSEDED');

-- AlterEnum
ALTER TYPE "TimelineEventType" ADD VALUE 'CONTRACT_TEXT_CONFIRM';
ALTER TYPE "TimelineEventType" ADD VALUE 'CONTRACT_COMPARE';

-- AlterTable
ALTER TABLE "TradingAttachment" ADD COLUMN     "kind" "AttachmentKind" NOT NULL DEFAULT 'OTHER',
ADD COLUMN     "deletedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "ContractTextVersion" (
    "id" TEXT NOT NULL,
    "subjectType" TEXT NOT NULL,
    "supplyOfferId" TEXT,
    "customerLeadId" TEXT,
    "role" "ContractTextRole" NOT NULL,
    "status" "ContractTextStatus" NOT NULL DEFAULT 'DRAFT',
    "bodyText" TEXT NOT NULL,
    "ocrRaw" TEXT,
    "aiProofreadMeta" JSONB,
    "sourceAttachmentId" TEXT,
    "confirmedAt" TIMESTAMP(3),
    "confirmedById" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ContractTextVersion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ContractTextVersion_supplyOfferId_role_status_idx" ON "ContractTextVersion"("supplyOfferId", "role", "status");

-- CreateIndex
CREATE INDEX "ContractTextVersion_customerLeadId_role_status_idx" ON "ContractTextVersion"("customerLeadId", "role", "status");

-- CreateIndex
CREATE INDEX "ContractTextVersion_sourceAttachmentId_idx" ON "ContractTextVersion"("sourceAttachmentId");

-- CreateIndex
CREATE INDEX "ContractTextVersion_createdById_idx" ON "ContractTextVersion"("createdById");

-- DropIndex (replaced by composite deletedAt indexes)
DROP INDEX IF EXISTS "TradingAttachment_customerLeadId_idx";
DROP INDEX IF EXISTS "TradingAttachment_supplyOfferId_idx";

-- CreateIndex
CREATE INDEX "TradingAttachment_customerLeadId_deletedAt_idx" ON "TradingAttachment"("customerLeadId", "deletedAt");

-- CreateIndex
CREATE INDEX "TradingAttachment_supplyOfferId_deletedAt_idx" ON "TradingAttachment"("supplyOfferId", "deletedAt");

-- CreateIndex
CREATE INDEX "TradingAttachment_kind_idx" ON "TradingAttachment"("kind");

-- AddForeignKey
ALTER TABLE "TradingAttachment" ADD CONSTRAINT "TradingAttachment_supplyOfferId_fkey" FOREIGN KEY ("supplyOfferId") REFERENCES "SupplyOffer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TradingAttachment" ADD CONSTRAINT "TradingAttachment_customerLeadId_fkey" FOREIGN KEY ("customerLeadId") REFERENCES "CustomerLead"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContractTextVersion" ADD CONSTRAINT "ContractTextVersion_supplyOfferId_fkey" FOREIGN KEY ("supplyOfferId") REFERENCES "SupplyOffer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContractTextVersion" ADD CONSTRAINT "ContractTextVersion_customerLeadId_fkey" FOREIGN KEY ("customerLeadId") REFERENCES "CustomerLead"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContractTextVersion" ADD CONSTRAINT "ContractTextVersion_sourceAttachmentId_fkey" FOREIGN KEY ("sourceAttachmentId") REFERENCES "TradingAttachment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContractTextVersion" ADD CONSTRAINT "ContractTextVersion_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContractTextVersion" ADD CONSTRAINT "ContractTextVersion_confirmedById_fkey" FOREIGN KEY ("confirmedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
