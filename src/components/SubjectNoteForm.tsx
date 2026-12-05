"use client";

import { useActionState, useEffect, useRef } from "react";
import { NoteComposerFields } from "@/components/NoteComposerFields";

export type NoteActionState = {
  error?: string;
  ok?: boolean;
  // Domain actions may carry extra keys; SubjectNoteForm only reads error/ok.
  [key: string]: unknown;
};

type NoteAction = (
  prev: NoteActionState,
  formData: FormData,
) => Promise<NoteActionState>;

const initial: NoteActionState = {};

/**
 * Shared timeline NOTE composer for supply / customer / party.
 * Hidden field name+value identify the subject; action stays domain-specific.
 */
export function SubjectNoteForm({
  action,
  hiddenField,
  canEdit,
  showReminder,
}: {
  action: NoteAction;
  hiddenField: { name: string; value: string };
  canEdit: boolean;
  showReminder: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, initial);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state]);

  if (!canEdit) {
    return <p className="muted">唯读用户不可新增日志。</p>;
  }

  return (
    <form ref={formRef} action={formAction} className="note-composer">
      <input
        type="hidden"
        name={hiddenField.name}
        value={hiddenField.value}
      />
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
      <NoteComposerFields showReminder={showReminder} />
      {typeof state.error === "string" && state.error ? (
        <p className="form-msg--error">{state.error}</p>
      ) : null}
      <div className="party-actions">
        <button type="submit" disabled={pending} className="btn-primary">
          {pending ? "送出中…" : "写入日志"}
        </button>
      </div>
    </form>
  );
}
