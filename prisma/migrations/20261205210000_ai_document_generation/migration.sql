-- CreateEnum
CREATE TYPE "DocDraftStatus" AS ENUM ('DRAFT', 'FINAL');

-- CreateEnum
CREATE TYPE "DocVersionKind" AS ENUM ('INITIAL', 'REVISION', 'FINAL', 'MANUAL');

-- CreateTable
CREATE TABLE "DocTemplate" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "nameZh" TEXT NOT NULL,
    "description" TEXT,
    "systemPrompt" TEXT NOT NULL,
    "outlineHint" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DocTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DocDraft" (
    "id" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "title" TEXT,
    "status" "DocDraftStatus" NOT NULL DEFAULT 'DRAFT',
    "briefText" TEXT NOT NULL DEFAULT '',
    "ocrText" TEXT,
    "bodyText" TEXT NOT NULL DEFAULT '',
    "finalBodyText" TEXT,
    "finalizedAt" TIMESTAMP(3),
    "pdfStorageKey" TEXT,
    "pdfFileUrl" TEXT,
    "pdfFileName" TEXT,
    "pdfSizeBytes" INTEGER,
    "pdfGeneratedAt" TIMESTAMP(3),
    "createdByUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DocDraft_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DocDraftVersion" (
    "id" TEXT NOT NULL,
    "draftId" TEXT NOT NULL,
    "revision" INTEGER NOT NULL,
    "kind" "DocVersionKind" NOT NULL,
    "bodyText" TEXT NOT NULL,
    "instruction" TEXT,
    "model" TEXT,
    "meta" JSONB,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DocDraftVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DocSkillExample" (
    "id" TEXT NOT NULL,
    "templateId" TEXT,
    "title" TEXT,
    "briefText" TEXT,
    "bodyText" TEXT NOT NULL,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "isActive" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DocSkillExample_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DocTemplate_code_key" ON "DocTemplate"("code");

-- CreateIndex
CREATE INDEX "DocTemplate_isActive_sortOrder_idx" ON "DocTemplate"("isActive", "sortOrder");

-- CreateIndex
CREATE INDEX "DocDraft_createdByUserId_updatedAt_idx" ON "DocDraft"("createdByUserId", "updatedAt");

-- CreateIndex
CREATE INDEX "DocDraft_templateId_status_idx" ON "DocDraft"("templateId", "status");

-- CreateIndex
CREATE INDEX "DocDraft_status_updatedAt_idx" ON "DocDraft"("status", "updatedAt");

-- CreateIndex
CREATE INDEX "DocDraftVersion_draftId_createdAt_idx" ON "DocDraftVersion"("draftId", "createdAt");

-- CreateIndex
CREATE INDEX "DocDraftVersion_createdById_idx" ON "DocDraftVersion"("createdById");

-- CreateIndex
CREATE UNIQUE INDEX "DocDraftVersion_draftId_revision_key" ON "DocDraftVersion"("draftId", "revision");

-- CreateIndex
CREATE INDEX "DocSkillExample_templateId_isActive_idx" ON "DocSkillExample"("templateId", "isActive");

-- AddForeignKey
ALTER TABLE "DocTemplate" ADD CONSTRAINT "DocTemplate_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocDraft" ADD CONSTRAINT "DocDraft_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "DocTemplate"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocDraft" ADD CONSTRAINT "DocDraft_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocDraftVersion" ADD CONSTRAINT "DocDraftVersion_draftId_fkey" FOREIGN KEY ("draftId") REFERENCES "DocDraft"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocDraftVersion" ADD CONSTRAINT "DocDraftVersion_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocSkillExample" ADD CONSTRAINT "DocSkillExample_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "DocTemplate"("id") ON DELETE SET NULL ON UPDATE CASCADE;
