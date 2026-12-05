-- AlterEnum
ALTER TYPE "TimelineEventType" ADD VALUE 'SPEC_PDF_EXPORT';

-- AlterTable
ALTER TABLE "AttachmentTextVersion" ADD COLUMN     "pdfStorageKey" TEXT,
ADD COLUMN     "pdfFileUrl" TEXT,
ADD COLUMN     "pdfFileName" TEXT,
ADD COLUMN     "pdfSizeBytes" INTEGER,
ADD COLUMN     "pdfGeneratedAt" TIMESTAMP(3),
ADD COLUMN     "pdfGeneratedById" TEXT;

-- AddForeignKey
ALTER TABLE "AttachmentTextVersion" ADD CONSTRAINT "AttachmentTextVersion_pdfGeneratedById_fkey" FOREIGN KEY ("pdfGeneratedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
