"use client";

import { addPartyNoteAction } from "@/app/actions/party";
import { SubjectNoteForm } from "@/components/SubjectNoteForm";

export function PartyNoteForm({
  partyId,
  canEdit,
}: {
  partyId: string;
  canEdit: boolean;
}) {
  return (
    <SubjectNoteForm
      action={addPartyNoteAction}
      hiddenField={{ name: "partyId", value: partyId }}
      canEdit={canEdit}
      showReminder={false}
    />
  );
}
