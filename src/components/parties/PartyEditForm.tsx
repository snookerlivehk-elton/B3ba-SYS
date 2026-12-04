"use client";

import { useActionState } from "react";
import type { Party, PartyRole } from "@prisma/client";
import {
  updatePartyAction,
  type PartyActionState,
} from "@/app/actions/party";
import { PartyFormFields } from "./PartyFormFields";

const initial: PartyActionState = {};

export function PartyEditForm({
  party,
  canEdit,
}: {
  party: Pick<
    Party,
    | "id"
    | "role"
    | "name"
    | "contactName"
    | "contactPhone"
    | "contactEmail"
    | "address"
  >;
  canEdit: boolean;
}) {
  const [state, formAction, pending] = useActionState(updatePartyAction, initial);

  return (
    <form action={formAction}>
      <input type="hidden" name="partyId" value={party.id} />
      <PartyFormFields
        readOnly={!canEdit}
        defaults={{
          role: party.role as PartyRole,
          name: party.name,
          contactName: party.contactName,
          contactPhone: party.contactPhone,
          contactEmail: party.contactEmail,
          address: party.address,
        }}
      />
      {state.error ? (
        <p style={{ color: "#b42318", margin: "0 0 0.75rem" }}>{state.error}</p>
      ) : null}
      {state.ok && !state.error ? (
        <p style={{ color: "#027a48", margin: "0 0 0.75rem" }}>已保存并写入更新日志</p>
      ) : null}
      {canEdit ? (
        <button type="submit" disabled={pending} style={{ cursor: "pointer" }}>
          {pending ? "保存中…" : "保存变更"}
        </button>
      ) : (
        <p style={{ margin: 0, color: "#5a6475" }}>唯读：无编辑权限（canEdit=false）</p>
      )}
    </form>
  );
}
