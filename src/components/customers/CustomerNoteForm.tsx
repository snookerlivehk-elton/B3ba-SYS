"use client";

import { addCustomerNoteAction } from "@/app/actions/customer";
import { SubjectNoteForm } from "@/components/SubjectNoteForm";

export function CustomerNoteForm({
  customerLeadId,
  canEdit,
}: {
  customerLeadId: string;
  canEdit: boolean;
}) {
  return (
    <SubjectNoteForm
      action={addCustomerNoteAction}
      hiddenField={{ name: "customerLeadId", value: customerLeadId }}
      canEdit={canEdit}
      showReminder
    />
  );
}
