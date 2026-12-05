/**
 * Stub hook for later Resend / bot reminder delivery.
 * MVP: no email, no push — call sites may invoke this after creating a ReminderTodo.
 */
export type NotifyReminderInput = {
  reminderTodoId: string;
  dueAt: Date;
  title: string;
  titleTag?: string | null;
  body?: string | null;
  supplyOfferId?: string | null;
  customerLeadId?: string | null;
  createdByUserId: string;
};

export async function notifyReminder(
  input: NotifyReminderInput,
): Promise<void> {
  void input;
  // Intentionally empty — wire Resend/bot later. No push in MVP.
}
