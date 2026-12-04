-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "AppRole" AS ENUM ('SYS_ADMIN', 'USER');

-- CreateEnum
CREATE TYPE "PartyRole" AS ENUM ('SUPPLIER', 'INTERMEDIARY');

-- CreateEnum
CREATE TYPE "SupplyStatus" AS ENUM ('CURRENT', 'HOT', 'SOLD', 'CLOSED');

-- CreateEnum
CREATE TYPE "CustomerStatus" AS ENUM ('REAL', 'GENERAL', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "TimelineEventType" AS ENUM ('CREATED', 'FIELD_CHANGE', 'STATUS_CHANGE', 'NOTE', 'TEMPLATE_NOTE_CHANGE', 'ATTACHMENT', 'VIEW', 'MATCH_REFRESH', 'CONTRACT_SLOT', 'CONTRACT_VERIFY', 'OWNER_TRANSFER', 'SYSTEM');

-- CreateEnum
CREATE TYPE "TimelineVisibility" AS ENUM ('INTERNAL', 'SHARED', 'PUBLIC');

-- CreateEnum
CREATE TYPE "ContractSlotKind" AS ENUM ('PRIMARY_CONTRACT', 'SUPPLEMENT', 'WARRANTY', 'QUOTE_ATTACHMENT', 'ATTACHMENT', 'OTHER');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT,
    "passwordHash" TEXT NOT NULL,
    "role" "AppRole" NOT NULL DEFAULT 'USER',
    "canEdit" BOOLEAN NOT NULL DEFAULT true,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SpecCategory" (
    "id" TEXT NOT NULL,
    "nameZh" TEXT NOT NULL,
    "nameEn" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "SpecCategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SpecAttribute" (
    "id" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "labelZh" TEXT NOT NULL,
    "labelEn" TEXT,
    "valueType" TEXT NOT NULL,
    "enumOptions" JSONB,
    "isRequired" BOOLEAN NOT NULL DEFAULT false,
    "isMatchKey" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "SpecAttribute_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TradeTermDict" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "labelZh" TEXT NOT NULL,
    "labelEn" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "TradeTermDict_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CurrencyDict" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "labelZh" TEXT NOT NULL,
    "labelEn" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "CurrencyDict_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Party" (
    "id" TEXT NOT NULL,
    "role" "PartyRole" NOT NULL,
    "name" TEXT NOT NULL,
    "contactName" TEXT,
    "contactPhone" TEXT,
    "contactEmail" TEXT,
    "address" TEXT,
    "createdByUserId" TEXT NOT NULL,
    "lastTimelineAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Party_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomerLead" (
    "id" TEXT NOT NULL,
    "partyId" TEXT NOT NULL,
    "createdByUserId" TEXT NOT NULL,
    "status" "CustomerStatus" NOT NULL DEFAULT 'GENERAL',
    "title" TEXT NOT NULL,
    "companyName" TEXT,
    "contactName" TEXT,
    "contactPhone" TEXT,
    "contactEmail" TEXT,
    "quantityMin" DOUBLE PRECISION,
    "quantityMax" DOUBLE PRECISION,
    "targetPrice" DOUBLE PRECISION,
    "currency" TEXT NOT NULL DEFAULT 'CNY',
    "templateNote" TEXT,
    "specValues" JSONB NOT NULL DEFAULT '{}',
    "tradeTermCodes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "lastTimelineAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CustomerLead_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SupplyOffer" (
    "id" TEXT NOT NULL,
    "partyId" TEXT NOT NULL,
    "createdByUserId" TEXT NOT NULL,
    "status" "SupplyStatus" NOT NULL DEFAULT 'CURRENT',
    "title" TEXT,
    "listingCode" TEXT,
    "channelName" TEXT,
    "goodsForm" TEXT,
    "brand" TEXT,
    "model" TEXT,
    "chassisModel" TEXT,
    "memoryLabel" TEXT,
    "nicLabel" TEXT,
    "gpuCount" INTEGER,
    "gpuModule" TEXT,
    "cpuSpec" TEXT,
    "storageSpec" TEXT,
    "goodsCondition" TEXT,
    "burnInStatus" TEXT,
    "qtyTotal" DOUBLE PRECISION,
    "qtySold" DOUBLE PRECISION,
    "quantityAvailable" DOUBLE PRECISION,
    "originRegion" TEXT,
    "originCity" TEXT,
    "deliveryRegion" TEXT,
    "deliveryCity" TEXT,
    "deliveryStatus" TEXT,
    "spotOrForward" TEXT,
    "sellerEntityTier" TEXT,
    "buyerEntityReq" TEXT,
    "verificationModes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "buyerVerifyReqs" TEXT,
    "pickupFlow" TEXT,
    "tradeProcessNotes" TEXT,
    "trackRecordNote" TEXT,
    "urgencyNote" TEXT,
    "offerValidUntil" TIMESTAMP(3),
    "intermediaryFeePayer" TEXT,
    "intermediaryFeePctMin" DOUBLE PRECISION,
    "intermediaryFeePctMax" DOUBLE PRECISION,
    "supplierName" TEXT,
    "contactName" TEXT,
    "contactPhone" TEXT,
    "contactEmail" TEXT,
    "templateNote" TEXT,
    "specValues" JSONB,
    "tradeTermCodes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "isIncomplete" BOOLEAN NOT NULL DEFAULT false,
    "missingFields" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "lastTimelineAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SupplyOffer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SupplyPricePackage" (
    "id" TEXT NOT NULL,
    "supplyOfferId" TEXT NOT NULL,
    "label" TEXT,
    "leadTimeText" TEXT,
    "leadTimeDaysMin" INTEGER,
    "leadTimeDaysMax" INTEGER,
    "moq" DOUBLE PRECISION,
    "maxContracts" INTEGER,
    "qtyAvailableOverride" DOUBLE PRECISION,
    "currency" TEXT NOT NULL,
    "priceUnit" TEXT NOT NULL DEFAULT 'ONE',
    "unitPriceAmount" DOUBLE PRECISION,
    "unitPriceQuote" DOUBLE PRECISION,
    "commissionAdd" DOUBLE PRECISION,
    "unitPriceAllIn" DOUBLE PRECISION,
    "paymentMethod" TEXT,
    "prepayPercent" DOUBLE PRECISION,
    "counterGuaranteePct" DOUBLE PRECISION,
    "performanceBondPct" DOUBLE PRECISION,
    "performanceBondType" TEXT,
    "deliveryPenaltyPct" DOUBLE PRECISION,
    "resalePenaltyPct" DOUBLE PRECISION,
    "allowedLcBanks" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "priceEffectiveFrom" TIMESTAMP(3),
    "quoteInvalidBefore" TIMESTAMP(3),
    "notes" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SupplyPricePackage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TradingTimelineEntry" (
    "id" TEXT NOT NULL,
    "subjectType" TEXT NOT NULL,
    "customerLeadId" TEXT,
    "supplyOfferId" TEXT,
    "partyId" TEXT,
    "eventType" "TimelineEventType" NOT NULL,
    "visibility" "TimelineVisibility" NOT NULL DEFAULT 'PUBLIC',
    "title" TEXT,
    "body" TEXT,
    "diff" JSONB,
    "relatedEntityType" TEXT,
    "relatedEntityId" TEXT,
    "voided" BOOLEAN NOT NULL DEFAULT false,
    "voidedAt" TIMESTAMP(3),
    "voidedByUserId" TEXT,
    "voidReason" TEXT,
    "actorUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TradingTimelineEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TradingAttachment" (
    "id" TEXT NOT NULL,
    "timelineId" TEXT NOT NULL,
    "customerLeadId" TEXT,
    "supplyOfferId" TEXT,
    "partyId" TEXT,
    "contractSlotId" TEXT,
    "storageKey" TEXT,
    "fileUrl" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "mimeType" TEXT,
    "sizeBytes" INTEGER NOT NULL,
    "visibility" "TimelineVisibility" NOT NULL DEFAULT 'PUBLIC',
    "uploadedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TradingAttachment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MatchHit" (
    "id" TEXT NOT NULL,
    "supplyOfferId" TEXT NOT NULL,
    "customerLeadId" TEXT NOT NULL,
    "score" DOUBLE PRECISION NOT NULL,
    "scoreBreakdown" JSONB NOT NULL,
    "aiScore" DOUBLE PRECISION,
    "aiRationale" TEXT,
    "scorerVersion" TEXT,
    "matchedTermCodes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "isStale" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MatchHit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ContractSlot" (
    "id" TEXT NOT NULL,
    "supplyOfferId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "kind" "ContractSlotKind" NOT NULL DEFAULT 'PRIMARY_CONTRACT',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ContractSlot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ContractSlotVersion" (
    "id" TEXT NOT NULL,
    "slotId" TEXT NOT NULL,
    "revision" INTEGER NOT NULL,
    "isCurrent" BOOLEAN NOT NULL DEFAULT true,
    "bodyText" TEXT,
    "ocrRaw" TEXT,
    "fileUrl" TEXT,
    "fileName" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ContractSlotVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DealContract" (
    "id" TEXT NOT NULL,
    "supplyOfferId" TEXT NOT NULL,
    "slotId" TEXT NOT NULL,
    "contentRevisionId" TEXT NOT NULL,
    "buyerPartyJson" JSONB NOT NULL,
    "sellerPartyJson" JSONB NOT NULL,
    "termsJson" JSONB,
    "draftBodyText" TEXT,
    "canonicalBodyText" TEXT,
    "canonicalPdfHash" TEXT,
    "canonicalPdfUrl" TEXT,
    "exportedAt" TIMESTAMP(3),
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DealContract_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SignedContractSubmission" (
    "id" TEXT NOT NULL,
    "supplyOfferId" TEXT NOT NULL,
    "slotId" TEXT NOT NULL,
    "contentRevisionId" TEXT NOT NULL,
    "dealContractId" TEXT,
    "fileUrl" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "extractedText" TEXT,
    "ruleDiffJson" JSONB,
    "aiReportJson" JSONB,
    "riskLevel" TEXT,
    "humanDecision" TEXT,
    "aiRan" BOOLEAN NOT NULL DEFAULT false,
    "uploadedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SignedContractSubmission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SupplyClientReport" (
    "id" TEXT NOT NULL,
    "supplyOfferId" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "fieldSelectionJson" JSONB NOT NULL,
    "pdfUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SupplyClientReport_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "SpecAttribute_categoryId_idx" ON "SpecAttribute"("categoryId");

-- CreateIndex
CREATE UNIQUE INDEX "SpecAttribute_categoryId_key_key" ON "SpecAttribute"("categoryId", "key");

-- CreateIndex
CREATE UNIQUE INDEX "TradeTermDict_code_key" ON "TradeTermDict"("code");

-- CreateIndex
CREATE UNIQUE INDEX "CurrencyDict_code_key" ON "CurrencyDict"("code");

-- CreateIndex
CREATE INDEX "Party_role_name_idx" ON "Party"("role", "name");

-- CreateIndex
CREATE INDEX "Party_createdByUserId_idx" ON "Party"("createdByUserId");

-- CreateIndex
CREATE INDEX "Party_lastTimelineAt_idx" ON "Party"("lastTimelineAt");

-- CreateIndex
CREATE INDEX "CustomerLead_status_updatedAt_idx" ON "CustomerLead"("status", "updatedAt");

-- CreateIndex
CREATE INDEX "CustomerLead_partyId_idx" ON "CustomerLead"("partyId");

-- CreateIndex
CREATE INDEX "CustomerLead_createdByUserId_idx" ON "CustomerLead"("createdByUserId");

-- CreateIndex
CREATE INDEX "CustomerLead_lastTimelineAt_idx" ON "CustomerLead"("lastTimelineAt");

-- CreateIndex
CREATE INDEX "SupplyOffer_status_updatedAt_idx" ON "SupplyOffer"("status", "updatedAt");

-- CreateIndex
CREATE INDEX "SupplyOffer_partyId_idx" ON "SupplyOffer"("partyId");

-- CreateIndex
CREATE INDEX "SupplyOffer_createdByUserId_idx" ON "SupplyOffer"("createdByUserId");

-- CreateIndex
CREATE INDEX "SupplyOffer_isIncomplete_idx" ON "SupplyOffer"("isIncomplete");

-- CreateIndex
CREATE INDEX "SupplyOffer_lastTimelineAt_idx" ON "SupplyOffer"("lastTimelineAt");

-- CreateIndex
CREATE INDEX "SupplyPricePackage_supplyOfferId_idx" ON "SupplyPricePackage"("supplyOfferId");

-- CreateIndex
CREATE INDEX "TradingTimelineEntry_customerLeadId_createdAt_idx" ON "TradingTimelineEntry"("customerLeadId", "createdAt");

-- CreateIndex
CREATE INDEX "TradingTimelineEntry_supplyOfferId_createdAt_idx" ON "TradingTimelineEntry"("supplyOfferId", "createdAt");

-- CreateIndex
CREATE INDEX "TradingTimelineEntry_partyId_createdAt_idx" ON "TradingTimelineEntry"("partyId", "createdAt");

-- CreateIndex
CREATE INDEX "TradingTimelineEntry_actorUserId_createdAt_idx" ON "TradingTimelineEntry"("actorUserId", "createdAt");

-- CreateIndex
CREATE INDEX "TradingTimelineEntry_eventType_createdAt_idx" ON "TradingTimelineEntry"("eventType", "createdAt");

-- CreateIndex
CREATE INDEX "TradingAttachment_timelineId_idx" ON "TradingAttachment"("timelineId");

-- CreateIndex
CREATE INDEX "TradingAttachment_customerLeadId_idx" ON "TradingAttachment"("customerLeadId");

-- CreateIndex
CREATE INDEX "TradingAttachment_supplyOfferId_idx" ON "TradingAttachment"("supplyOfferId");

-- CreateIndex
CREATE INDEX "TradingAttachment_partyId_idx" ON "TradingAttachment"("partyId");

-- CreateIndex
CREATE INDEX "TradingAttachment_contractSlotId_idx" ON "TradingAttachment"("contractSlotId");

-- CreateIndex
CREATE INDEX "MatchHit_supplyOfferId_score_idx" ON "MatchHit"("supplyOfferId", "score");

-- CreateIndex
CREATE INDEX "MatchHit_customerLeadId_score_idx" ON "MatchHit"("customerLeadId", "score");

-- CreateIndex
CREATE UNIQUE INDEX "MatchHit_supplyOfferId_customerLeadId_key" ON "MatchHit"("supplyOfferId", "customerLeadId");

-- CreateIndex
CREATE INDEX "ContractSlot_supplyOfferId_sortOrder_idx" ON "ContractSlot"("supplyOfferId", "sortOrder");

-- CreateIndex
CREATE INDEX "ContractSlotVersion_slotId_isCurrent_idx" ON "ContractSlotVersion"("slotId", "isCurrent");

-- CreateIndex
CREATE UNIQUE INDEX "ContractSlotVersion_slotId_revision_key" ON "ContractSlotVersion"("slotId", "revision");

-- CreateIndex
CREATE INDEX "DealContract_supplyOfferId_slotId_idx" ON "DealContract"("supplyOfferId", "slotId");

-- CreateIndex
CREATE INDEX "DealContract_slotId_contentRevisionId_idx" ON "DealContract"("slotId", "contentRevisionId");

-- CreateIndex
CREATE INDEX "SignedContractSubmission_slotId_contentRevisionId_idx" ON "SignedContractSubmission"("slotId", "contentRevisionId");

-- CreateIndex
CREATE INDEX "SignedContractSubmission_supplyOfferId_idx" ON "SignedContractSubmission"("supplyOfferId");

-- CreateIndex
CREATE INDEX "SupplyClientReport_supplyOfferId_createdAt_idx" ON "SupplyClientReport"("supplyOfferId", "createdAt");

-- AddForeignKey
ALTER TABLE "SpecAttribute" ADD CONSTRAINT "SpecAttribute_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "SpecCategory"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Party" ADD CONSTRAINT "Party_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerLead" ADD CONSTRAINT "CustomerLead_partyId_fkey" FOREIGN KEY ("partyId") REFERENCES "Party"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerLead" ADD CONSTRAINT "CustomerLead_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplyOffer" ADD CONSTRAINT "SupplyOffer_partyId_fkey" FOREIGN KEY ("partyId") REFERENCES "Party"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplyOffer" ADD CONSTRAINT "SupplyOffer_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplyPricePackage" ADD CONSTRAINT "SupplyPricePackage_supplyOfferId_fkey" FOREIGN KEY ("supplyOfferId") REFERENCES "SupplyOffer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TradingTimelineEntry" ADD CONSTRAINT "TradingTimelineEntry_customerLeadId_fkey" FOREIGN KEY ("customerLeadId") REFERENCES "CustomerLead"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TradingTimelineEntry" ADD CONSTRAINT "TradingTimelineEntry_supplyOfferId_fkey" FOREIGN KEY ("supplyOfferId") REFERENCES "SupplyOffer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TradingTimelineEntry" ADD CONSTRAINT "TradingTimelineEntry_partyId_fkey" FOREIGN KEY ("partyId") REFERENCES "Party"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TradingTimelineEntry" ADD CONSTRAINT "TradingTimelineEntry_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TradingAttachment" ADD CONSTRAINT "TradingAttachment_timelineId_fkey" FOREIGN KEY ("timelineId") REFERENCES "TradingTimelineEntry"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TradingAttachment" ADD CONSTRAINT "TradingAttachment_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TradingAttachment" ADD CONSTRAINT "TradingAttachment_partyId_fkey" FOREIGN KEY ("partyId") REFERENCES "Party"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MatchHit" ADD CONSTRAINT "MatchHit_supplyOfferId_fkey" FOREIGN KEY ("supplyOfferId") REFERENCES "SupplyOffer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MatchHit" ADD CONSTRAINT "MatchHit_customerLeadId_fkey" FOREIGN KEY ("customerLeadId") REFERENCES "CustomerLead"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContractSlot" ADD CONSTRAINT "ContractSlot_supplyOfferId_fkey" FOREIGN KEY ("supplyOfferId") REFERENCES "SupplyOffer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContractSlotVersion" ADD CONSTRAINT "ContractSlotVersion_slotId_fkey" FOREIGN KEY ("slotId") REFERENCES "ContractSlot"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContractSlotVersion" ADD CONSTRAINT "ContractSlotVersion_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DealContract" ADD CONSTRAINT "DealContract_slotId_fkey" FOREIGN KEY ("slotId") REFERENCES "ContractSlot"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DealContract" ADD CONSTRAINT "DealContract_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SignedContractSubmission" ADD CONSTRAINT "SignedContractSubmission_slotId_fkey" FOREIGN KEY ("slotId") REFERENCES "ContractSlot"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SignedContractSubmission" ADD CONSTRAINT "SignedContractSubmission_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplyClientReport" ADD CONSTRAINT "SupplyClientReport_supplyOfferId_fkey" FOREIGN KEY ("supplyOfferId") REFERENCES "SupplyOffer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplyClientReport" ADD CONSTRAINT "SupplyClientReport_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

