"use client";

import { useActionState, useEffect, useRef } from "react";
import {
  addPartyNoteAction,
  type PartyActionState,
} from "@/app/actions/party";
import { NoteComposerFields } from "@/components/NoteComposerFields";

const initial: PartyActionState = {};

export function PartyNoteForm({
  partyId,
  canEdit,
}: {
  partyId: string;
  canEdit: boolean;
}) {
  const [state, formAction, pending] = useActionState(addPartyNoteAction, initial);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state]);

  if (!canEdit) {
    return <p className="muted">唯读用户不可新增日志。</p>;
  }

  return (
    <form ref={formRef} action={formAction} className="note-composer">
      <input type="hidden" name="partyId" value={partyId} />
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
      <NoteComposerFields showReminder={false} />
      {state.error ? <p className="form-msg--error">{state.error}</p> : null}
      <div className="party-actions">
        <button type="submit" disabled={pending} className="btn-primary">
          {pending ? "送出中…" : "写入日志"}
        </button>
      </div>
    </form>
  );
}
