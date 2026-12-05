"use client";

import { addSupplyNoteAction } from "@/app/actions/supply";
import { SubjectNoteForm } from "@/components/SubjectNoteForm";

export function SupplyNoteForm({
  supplyOfferId,
  canEdit,
}: {
  supplyOfferId: string;
  canEdit: boolean;
}) {
  return (
    <SubjectNoteForm
      action={addSupplyNoteAction}
      hiddenField={{ name: "supplyOfferId", value: supplyOfferId }}
      canEdit={canEdit}
      showReminder
    />
  );
}
