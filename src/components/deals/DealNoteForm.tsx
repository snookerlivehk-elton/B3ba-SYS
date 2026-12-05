"use client";

import { useActionState, useEffect, useRef } from "react";
import {
  addDealNoteAction,
  type DealActionState,
} from "@/app/actions/deal";
import { DealNoteComposerFields } from "./DealNoteComposerFields";

const initial: DealActionState = {};

export function DealNoteForm({
  dealId,
  canEdit,
}: {
  dealId: string;
  canEdit: boolean;
}) {
  const [state, formAction, pending] = useActionState(addDealNoteAction, initial);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state]);

  if (!canEdit) {
    return <p className="muted">唯读用户不可新增日志。</p>;
  }

  return (
    <form ref={formRef} action={formAction} className="note-composer">
      <input type="hidden" name="dealId" value={dealId} />
      <label className="field">
        <span className="field__label">新增日志（NOTE）</span>
        <textarea
          name="body"
          required
          rows={3}
          placeholder="洽谈进度、双方预备情况…"
          className="field__control"
        />
      </label>
      <DealNoteComposerFields showSync />
      {state.error ? <p className="form-msg--error">{state.error}</p> : null}
      <div className="party-actions">
        <button type="submit" disabled={pending} className="btn-primary">
          {pending ? "送出中…" : "写入日志"}
        </button>
      </div>
    </form>
  );
}
