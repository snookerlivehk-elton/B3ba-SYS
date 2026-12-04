"use client";

import { useActionState } from "react";
import {
  createCustomerAction,
  type CustomerActionState,
} from "@/app/actions/customer";
import { CustomerAiAssistShell } from "./CustomerAiAssistShell";
import { CustomerFormFields } from "./CustomerFormFields";
import type { PartyOption } from "@/components/supplies/PartyKeywordSelect";

const initial: CustomerActionState = {};

export function CustomerCreateForm({ parties }: { parties: PartyOption[] }) {
  const [state, formAction, pending] = useActionState(
    createCustomerAction,
    initial,
  );

  return (
    <form action={formAction}>
      <CustomerAiAssistShell />
      <CustomerFormFields parties={parties} />
      {state.error ? <p className="form-msg--error">{state.error}</p> : null}
      {state.gateMessages && state.gateMessages.length > 0 ? (
        <ul className="supply-gate-list">
          {state.gateMessages.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
      ) : null}
      <p className="muted" style={{ marginBottom: "0.75rem", fontSize: "0.85rem" }}>
        Save Gate：C1 标题硬挡；其余缺项可存并标「资料不完整」（无 PDF §5.2b）。
      </p>
      <div className="party-sticky-actions">
        <button type="submit" disabled={pending} className="btn-primary">
          {pending ? "建立中…" : "建立客源"}
        </button>
      </div>
    </form>
  );
}
