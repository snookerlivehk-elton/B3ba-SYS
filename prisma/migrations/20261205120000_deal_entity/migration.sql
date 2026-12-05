-- CreateEnum
CREATE TYPE "DealStatus" AS ENUM ('CONTINUE', 'TERMINATED');

-- CreateTable
CREATE TABLE "Deal" (
    "id" TEXT NOT NULL,
    "supplyOfferId" TEXT NOT NULL,
    "status" "DealStatus" NOT NULL DEFAULT 'CONTINUE',
    "createdByUserId" TEXT NOT NULL,
    "lastTimelineAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Deal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DealParticipant" (
    "id" TEXT NOT NULL,
    "dealId" TEXT NOT NULL,
    "customerLeadId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DealParticipant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DealUpdateLog" (
    "id" TEXT NOT NULL,
    "dealId" TEXT NOT NULL,
    "eventType" "TimelineEventType" NOT NULL,
    "title" TEXT,
    "body" TEXT,
    "titleTag" TEXT,
    "diff" JSONB,
    "syncedToLinked" BOOLEAN NOT NULL DEFAULT false,
    "actorUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DealUpdateLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Deal_supplyOfferId_status_idx" ON "Deal"("supplyOfferId", "status");

-- CreateIndex
CREATE INDEX "Deal_status_updatedAt_idx" ON "Deal"("status", "updatedAt");

-- CreateIndex
CREATE INDEX "Deal_createdByUserId_idx" ON "Deal"("createdByUserId");

-- CreateIndex
CREATE INDEX "Deal_lastTimelineAt_idx" ON "Deal"("lastTimelineAt");

-- CreateIndex
CREATE INDEX "DealParticipant_customerLeadId_idx" ON "DealParticipant"("customerLeadId");

-- CreateIndex
CREATE INDEX "DealParticipant_dealId_idx" ON "DealParticipant"("dealId");

-- CreateIndex
CREATE UNIQUE INDEX "DealParticipant_dealId_customerLeadId_key" ON "DealParticipant"("dealId", "customerLeadId");

-- CreateIndex
CREATE INDEX "DealUpdateLog_dealId_createdAt_idx" ON "DealUpdateLog"("dealId", "createdAt");

-- CreateIndex
CREATE INDEX "DealUpdateLog_actorUserId_createdAt_idx" ON "DealUpdateLog"("actorUserId", "createdAt");

-- CreateIndex
CREATE INDEX "DealUpdateLog_eventType_createdAt_idx" ON "DealUpdateLog"("eventType", "createdAt");

-- AddForeignKey
ALTER TABLE "Deal" ADD CONSTRAINT "Deal_supplyOfferId_fkey" FOREIGN KEY ("supplyOfferId") REFERENCES "SupplyOffer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Deal" ADD CONSTRAINT "Deal_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DealParticipant" ADD CONSTRAINT "DealParticipant_dealId_fkey" FOREIGN KEY ("dealId") REFERENCES "Deal"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DealParticipant" ADD CONSTRAINT "DealParticipant_customerLeadId_fkey" FOREIGN KEY ("customerLeadId") REFERENCES "CustomerLead"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DealUpdateLog" ADD CONSTRAINT "DealUpdateLog_dealId_fkey" FOREIGN KEY ("dealId") REFERENCES "Deal"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DealUpdateLog" ADD CONSTRAINT "DealUpdateLog_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
