"use client";

import { useActionState, useEffect, useRef } from "react";
import {
  addPartyNoteAction,
  type PartyActionState,
} from "@/app/actions/party";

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
    return (
      <p style={{ margin: 0, color: "#5a6475" }}>唯读用户不可新增日志。</p>
    );
  }

  return (
    <form ref={formRef} action={formAction}>
      <input type="hidden" name="partyId" value={partyId} />
      <label style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        <span>新增日志（NOTE）</span>
        <textarea
          name="body"
          required
          rows={3}
          placeholder="自由文字更新…"
          style={{
            padding: "0.45rem 0.55rem",
            border: "1px solid #c5ccd8",
            borderRadius: 4,
            resize: "vertical",
          }}
        />
      </label>
      {state.error ? (
        <p style={{ color: "#b42318", margin: "0.5rem 0 0" }}>{state.error}</p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        style={{ marginTop: "0.75rem", cursor: "pointer" }}
      >
        {pending ? "送出中…" : "写入日志"}
      </button>
    </form>
  );
}
