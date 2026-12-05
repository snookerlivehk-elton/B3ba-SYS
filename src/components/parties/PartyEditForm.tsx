"use client";

import { useActionState, useEffect, useState } from "react";
import type { Party, PartyRole } from "@prisma/client";
import {
  updatePartyAction,
  type PartyActionState,
} from "@/app/actions/party";
import { DetailViewList, DetailViewRow } from "@/components/DetailView";
import { PARTY_ROLE_LABELS } from "@/lib/trading/statusLabels";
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
  const [editing, setEditing] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [state, formAction, pending] = useActionState(updatePartyAction, initial);

  useEffect(() => {
    if (state.ok) setEditing(false);
  }, [state]);

  if (!editing) {
    return (
      <>
        <DetailViewList>
          <DetailViewRow
            label="角色"
            value={PARTY_ROLE_LABELS[party.role as PartyRole]}
          />
          <DetailViewRow label="名称" value={party.name} />
          <DetailViewRow label="联络人" value={party.contactName} />
          <DetailViewRow label="电话" value={party.contactPhone} />
          <DetailViewRow label="电邮" value={party.contactEmail} />
          <DetailViewRow label="地址" value={party.address} />
        </DetailViewList>
        {state.ok && !state.error ? (
          <p className="form-msg--ok">已保存并写入更新日志</p>
        ) : null}
        {canEdit ? (
          <div className="party-actions">
            <button
              type="button"
              className="btn-primary"
              onClick={() => setEditing(true)}
            >
              编辑
            </button>
          </div>
        ) : (
          <p className="muted">唯读：无编辑权限（canEdit=false）</p>
        )}
      </>
    );
  }

  return (
    <form key={formKey} action={formAction}>
      <input type="hidden" name="partyId" value={party.id} />
      <PartyFormFields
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
      <div className="party-actions party-actions--row">
        <button type="submit" disabled={pending} className="btn-primary">
          {pending ? "保存中…" : "保存变更"}
        </button>
        <button
          type="button"
          className="btn-secondary"
          disabled={pending}
          onClick={() => {
            setEditing(false);
            setFormKey((k) => k + 1);
          }}
        >
          取消
        </button>
      </div>
    </form>
  );
}
