import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { notifyReminder } from "./notifyReminder";

export type UpsertReminderFromNoteInput = {
  timelineEntryId: string;
  supplyOfferId?: string | null;
  customerLeadId?: string | null;
  createdByUserId: string;
  titleTag?: string | null;
  title: string;
  body?: string | null;
  dueAt: Date;
};

/**
 * Create or update a ReminderTodo tied to a supply/customer NOTE.
 * Party notes do not create reminders (待办 is supply/customer only).
 */
export async function upsertReminderFromNote(
  input: UpsertReminderFromNoteInput,
  tx: Prisma.TransactionClient | typeof prisma = prisma,
): Promise<{ id: string } | null> {
  if (!input.supplyOfferId && !input.customerLeadId) return null;

  const row = await tx.reminderTodo.upsert({
    where: { timelineEntryId: input.timelineEntryId },
    create: {
      timelineEntryId: input.timelineEntryId,
      supplyOfferId: input.supplyOfferId ?? null,
      customerLeadId: input.customerLeadId ?? null,
      createdByUserId: input.createdByUserId,
      titleTag: input.titleTag ?? null,
      title: input.title,
      body: input.body ?? null,
      dueAt: input.dueAt,
    },
    update: {
      supplyOfferId: input.supplyOfferId ?? null,
      customerLeadId: input.customerLeadId ?? null,
      titleTag: input.titleTag ?? null,
      title: input.title,
      body: input.body ?? null,
      dueAt: input.dueAt,
      completedAt: null,
    },
    select: { id: true },
  });

  await notifyReminder({
    reminderTodoId: row.id,
    dueAt: input.dueAt,
    title: input.title,
    titleTag: input.titleTag,
    body: input.body,
    supplyOfferId: input.supplyOfferId,
    customerLeadId: input.customerLeadId,
    createdByUserId: input.createdByUserId,
  });

  return row;
}
