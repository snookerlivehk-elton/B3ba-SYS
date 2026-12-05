import type { Prisma, TimelineEventType } from "@prisma/client";
import { prisma } from "@/lib/db";
import type { AppendDealUpdateLogInput } from "./dealUpdateLog";

export type AppendDealUpdateLogResult = {
  id: string;
  createdAt: Date;
  eventType: TimelineEventType;
  title: string | null;
  body: string | null;
};

/**
 * Persist one DealUpdateLog and bump Deal.lastTimelineAt.
 */
export async function appendDealUpdateLog(
  input: AppendDealUpdateLogInput,
  tx: Prisma.TransactionClient | typeof prisma = prisma,
): Promise<AppendDealUpdateLogResult> {
  const now = new Date();
  const diff =
    input.diff == null ? undefined : (input.diff as Prisma.InputJsonValue);

  const entry = await tx.dealUpdateLog.create({
    data: {
      dealId: input.dealId,
      eventType: input.eventType,
      title: input.title ?? null,
      body: input.body ?? null,
      titleTag: input.titleTag ?? null,
      syncedToLinked: Boolean(input.syncedToLinked),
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

  await tx.deal.update({
    where: { id: input.dealId },
    data: { lastTimelineAt: entry.createdAt },
  });

  return entry;
}
