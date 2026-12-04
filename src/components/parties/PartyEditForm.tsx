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
      {state.error ? <p className="form-msg--error">{state.error}</p> : null}
      {state.ok && !state.error ? (
        <p className="form-msg--ok">已保存并写入更新日志</p>
      ) : null}
      {canEdit ? (
        <div className="party-sticky-actions">
          <button type="submit" disabled={pending} className="btn-primary">
            {pending ? "保存中…" : "保存变更"}
          </button>
        </div>
      ) : (
        <p className="muted">唯读：无编辑权限（canEdit=false）</p>
      )}
    </form>
  );
}
