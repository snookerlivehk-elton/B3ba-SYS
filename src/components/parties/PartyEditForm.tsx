"use client";

import { useActionState, useEffect, useState } from "react";
import type { Party } from "@prisma/client";
import {
  updatePartyAction,
  type PartyActionState,
} from "@/app/actions/party";
import { DetailViewList, DetailViewRow } from "@/components/DetailView";
import { PartyFormFields } from "./PartyFormFields";

const initial: PartyActionState = {};

export function PartyEditForm({
  party,
  canEdit,
}: {
  party: Pick<
    Party,
    | "id"
    | "recordCode"
    | "name"
    | "contactName"
    | "contactPhone"
    | "contactEmail"
    | "address"
    | "remarks"
    | "isDisabled"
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
            label="编号"
            value={<span className="record-code record-code--solo">{party.recordCode}</span>}
          />
          <DetailViewRow label="名称" value={party.name} />
          <DetailViewRow label="联络人" value={party.contactName} />
          <DetailViewRow label="电话" value={party.contactPhone} />
          <DetailViewRow label="电邮" value={party.contactEmail} />
          <DetailViewRow label="地址" value={party.address} />
          <DetailViewRow label="备注" value={party.remarks} />
          <DetailViewRow
            label="停用"
            value={party.isDisabled ? "是" : "否"}
          />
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
      <p className="record-code-banner">
        编号 <span className="record-code record-code--solo">{party.recordCode}</span>
        <span className="muted">（建立后不可改）</span>
      </p>
      <PartyFormFields
        defaults={{
          name: party.name,
          contactName: party.contactName,
          contactPhone: party.contactPhone,
          contactEmail: party.contactEmail,
          address: party.address,
          remarks: party.remarks,
          isDisabled: party.isDisabled,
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
