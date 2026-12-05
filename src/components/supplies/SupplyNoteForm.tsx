"use client";

import { useActionState, useEffect, useRef } from "react";
import {
  addSupplyNoteAction,
  type SupplyActionState,
} from "@/app/actions/supply";
import { NoteComposerFields } from "@/components/NoteComposerFields";

const initial: SupplyActionState = {};

export function SupplyNoteForm({
  supplyOfferId,
  canEdit,
}: {
  supplyOfferId: string;
  canEdit: boolean;
}) {
  const [state, formAction, pending] = useActionState(addSupplyNoteAction, initial);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state]);

  if (!canEdit) {
    return <p className="muted">唯读用户不可新增日志。</p>;
  }

  return (
    <form ref={formRef} action={formAction} className="note-composer">
      <input type="hidden" name="supplyOfferId" value={supplyOfferId} />
      <label className="field">
        <span className="field__label">新增日志（NOTE）</span>
        <textarea
          name="body"
          required
          rows={3}
          placeholder="自由文字更新…"
          className="field__control"
        />
      </label>
      <NoteComposerFields showReminder />
      {state.error ? <p className="form-msg--error">{state.error}</p> : null}
      <div className="party-actions">
        <button type="submit" disabled={pending} className="btn-primary">
          {pending ? "送出中…" : "写入日志"}
        </button>
      </div>
    </form>
  );
}
