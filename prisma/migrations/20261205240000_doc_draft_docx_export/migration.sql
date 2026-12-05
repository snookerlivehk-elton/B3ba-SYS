-- AlterTable
ALTER TABLE "DocDraft" ADD COLUMN     "docxStorageKey" TEXT,
ADD COLUMN     "docxFileUrl" TEXT,
ADD COLUMN     "docxFileName" TEXT,
ADD COLUMN     "docxSizeBytes" INTEGER,
ADD COLUMN     "docxGeneratedAt" TIMESTAMP(3);
