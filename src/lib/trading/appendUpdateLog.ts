import type { Prisma, TimelineEventType } from "@prisma/client";
import { prisma } from "@/lib/db";
import {
  assertSubjectIds,
  type AppendUpdateLogInput,
} from "./updateLog";

export type AppendUpdateLogResult = {
  id: string;
  createdAt: Date;
  eventType: TimelineEventType;
  title: string | null;
  body: string | null;
};

/**
 * Persist one TradingTimelineEntry and bump the subject's lastTimelineAt.
 * Pass `tx` when composing with other writes in the same transaction.
 */
export async function appendUpdateLog(
  input: AppendUpdateLogInput,
  tx: Prisma.TransactionClient | typeof prisma = prisma,
): Promise<AppendUpdateLogResult> {
  assertSubjectIds(input);
  const now = new Date();
  const diff =
    input.diff == null
      ? undefined
      : (input.diff as Prisma.InputJsonValue);

  const entry = await tx.tradingTimelineEntry.create({
    data: {
      subjectType: input.subjectType,
      supplyOfferId: input.supplyOfferId ?? null,
      customerLeadId: input.customerLeadId ?? null,
      partyId: input.partyId ?? null,
      eventType: input.eventType,
      title: input.title ?? null,
      body: input.body ?? null,
      titleTag: input.titleTag ?? null,
      reminderDueAt: input.reminderDueAt ?? null,
      relatedEntityType: input.relatedEntityType ?? null,
      relatedEntityId: input.relatedEntityId ?? null,
      diff,
      actorUserId: input.actorUserId,
      createdAt: now,
    },
    select: {
      id: true,
      createdAt: true,
      eventType: true,
      title: true,
      body: true,
    },
  });

  if (input.subjectType === "PARTY" && input.partyId) {
    await tx.party.update({
      where: { id: input.partyId },
      data: { lastTimelineAt: entry.createdAt },
    });
  } else if (input.subjectType === "SUPPLY_OFFER" && input.supplyOfferId) {
    await tx.supplyOffer.update({
      where: { id: input.supplyOfferId },
      data: { lastTimelineAt: entry.createdAt },
    });
  } else if (input.subjectType === "CUSTOMER_LEAD" && input.customerLeadId) {
    await tx.customerLead.update({
      where: { id: input.customerLeadId },
      data: { lastTimelineAt: entry.createdAt },
    });
  }

  return entry;
}
