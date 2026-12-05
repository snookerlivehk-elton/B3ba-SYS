-- AlterTable
ALTER TABLE "DocSkillExample" ADD COLUMN     "sourceDraftId" TEXT,
ALTER COLUMN "isActive" SET DEFAULT true;

-- CreateIndex
CREATE UNIQUE INDEX "DocSkillExample_sourceDraftId_key" ON "DocSkillExample"("sourceDraftId");

-- DropIndex
DROP INDEX "DocSkillExample_templateId_isActive_idx";

-- CreateIndex
CREATE INDEX "DocSkillExample_templateId_isActive_createdAt_idx" ON "DocSkillExample"("templateId", "isActive", "createdAt");

-- AddForeignKey
ALTER TABLE "DocSkillExample" ADD CONSTRAINT "DocSkillExample_sourceDraftId_fkey" FOREIGN KEY ("sourceDraftId") REFERENCES "DocDraft"("id") ON DELETE SET NULL ON UPDATE CASCADE;
