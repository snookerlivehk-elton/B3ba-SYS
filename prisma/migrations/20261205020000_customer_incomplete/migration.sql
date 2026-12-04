-- AlterTable
ALTER TABLE "CustomerLead" ADD COLUMN     "isIncomplete" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "missingFields" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- CreateIndex
CREATE INDEX "CustomerLead_isIncomplete_idx" ON "CustomerLead"("isIncomplete");
