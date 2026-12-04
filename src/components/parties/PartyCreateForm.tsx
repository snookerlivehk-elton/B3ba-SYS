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
    <form action={formAction}>
      <PartyFormFields />
      {state.error ? (
        <p style={{ color: "#b42318", margin: "0 0 0.75rem" }}>{state.error}</p>
      ) : null}
      <button type="submit" disabled={pending} style={{ cursor: "pointer" }}>
        {pending ? "建立中…" : "建立联络人"}
      </button>
    </form>
  );
}
