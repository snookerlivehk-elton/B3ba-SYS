-- AlterTable
ALTER TABLE "TradingTimelineEntry" ADD COLUMN "titleTag" TEXT;
ALTER TABLE "TradingTimelineEntry" ADD COLUMN "reminderDueAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "TradingTimelineEntry_reminderDueAt_idx" ON "TradingTimelineEntry"("reminderDueAt");

-- CreateTable
CREATE TABLE "ReminderTodo" (
    "id" TEXT NOT NULL,
    "supplyOfferId" TEXT,
    "customerLeadId" TEXT,
    "timelineEntryId" TEXT,
    "titleTag" TEXT,
    "title" TEXT NOT NULL,
    "body" TEXT,
    "dueAt" TIMESTAMP(3) NOT NULL,
    "completedAt" TIMESTAMP(3),
    "createdByUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReminderTodo_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ReminderTodo_timelineEntryId_key" ON "ReminderTodo"("timelineEntryId");

-- CreateIndex
CREATE INDEX "ReminderTodo_dueAt_completedAt_idx" ON "ReminderTodo"("dueAt", "completedAt");

-- CreateIndex
CREATE INDEX "ReminderTodo_supplyOfferId_idx" ON "ReminderTodo"("supplyOfferId");

-- CreateIndex
CREATE INDEX "ReminderTodo_customerLeadId_idx" ON "ReminderTodo"("customerLeadId");

-- CreateIndex
CREATE INDEX "ReminderTodo_createdByUserId_idx" ON "ReminderTodo"("createdByUserId");

-- AddForeignKey
ALTER TABLE "ReminderTodo" ADD CONSTRAINT "ReminderTodo_timelineEntryId_fkey" FOREIGN KEY ("timelineEntryId") REFERENCES "TradingTimelineEntry"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReminderTodo" ADD CONSTRAINT "ReminderTodo_supplyOfferId_fkey" FOREIGN KEY ("supplyOfferId") REFERENCES "SupplyOffer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReminderTodo" ADD CONSTRAINT "ReminderTodo_customerLeadId_fkey" FOREIGN KEY ("customerLeadId") REFERENCES "CustomerLead"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReminderTodo" ADD CONSTRAINT "ReminderTodo_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
