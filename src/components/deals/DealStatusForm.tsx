"use client";

import { useActionState } from "react";
import type { DealStatus } from "@prisma/client";
import {
  updateDealStatusAction,
  type DealActionState,
} from "@/app/actions/deal";
import { DEAL_STATUS_LABELS } from "@/lib/trading/dealLabels";

const initial: DealActionState = {};

export function DealStatusForm({
  dealId,
  status,
  canEdit,
}: {
  dealId: string;
  status: DealStatus;
  canEdit: boolean;
}) {
  const [state, formAction, pending] = useActionState(
    updateDealStatusAction,
    initial,
  );

  if (!canEdit) {
    return (
      <p className="deal-status-readonly">
        状态：{DEAL_STATUS_LABELS[status]}
        <span className="muted">（唯读）</span>
      </p>
    );
  }

  return (
    <form action={formAction} className="deal-status-form">
      <input type="hidden" name="dealId" value={dealId} />
      <fieldset className="note-tag-fieldset">
        <legend className="field__label">洽谈状态</legend>
        <div className="note-tag-row" role="radiogroup" aria-label="洽谈状态">
          {(Object.keys(DEAL_STATUS_LABELS) as DealStatus[]).map((value) => (
            <label key={value} className="note-tag-chip">
              <input
                type="radio"
                name="status"
                value={value}
                defaultChecked={status === value}
              />
              <span>{DEAL_STATUS_LABELS[value]}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {state.error ? <p className="form-msg--error">{state.error}</p> : null}
      {state.ok ? <p className="form-msg--ok">状态已更新</p> : null}
      <button type="submit" disabled={pending} className="btn-primary">
        {pending ? "更新中…" : "更新状态"}
      </button>
    </form>
  );
}
