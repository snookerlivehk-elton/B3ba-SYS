"use client";

import { useActionState } from "react";
import {
  createPartyAction,
  type PartyActionState,
} from "@/app/actions/party";
import { PartyFormFields } from "./PartyFormFields";

const initial: PartyActionState = {};

export function PartyCreateForm() {
  const [state, formAction, pending] = useActionState(createPartyAction, initial);

  return (
    <form action={formAction} className="form-with-fixed-cta">
      <PartyFormFields />
      {state.error ? <p className="form-msg--error">{state.error}</p> : null}
      <div className="party-sticky-actions">
        <button type="submit" disabled={pending} className="btn-primary">
          {pending ? "建立中…" : "建立联络人"}
        </button>
      </div>
    </form>
  );
}
