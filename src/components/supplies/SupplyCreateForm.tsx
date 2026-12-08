"use client";

import { useActionState } from "react";
import {
  createSupplyAction,
  type SupplyActionState,
} from "@/app/actions/supply";
import type { FieldLexicon } from "@/lib/trading/fieldLexicon";
import { SupplyAiAssistShell } from "./SupplyAiAssistShell";
import { SupplyFormFields } from "./SupplyFormFields";
import type { PartyOption } from "./PartyKeywordSelect";

const initial: SupplyActionState = {};

export function SupplyCreateForm({
  parties,
  lexicon,
  currencies,
}: {
  parties: PartyOption[];
  lexicon: FieldLexicon;
  currencies: string[];
}) {
  const [state, formAction, pending] = useActionState(createSupplyAction, initial);

  return (
    <form action={formAction} className="form-with-fixed-cta">
      <SupplyAiAssistShell />
      <SupplyFormFields
        parties={parties}
        lexicon={lexicon}
        currencies={currencies}
      />
      {state.error ? <p className="form-msg--error">{state.error}</p> : null}
      {state.gateMessages && state.gateMessages.length > 0 ? (
        <ul className="supply-gate-list">
          {state.gateMessages.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
      ) : null}
      <p className="muted" style={{ marginBottom: "0.75rem", fontSize: "0.85rem" }}>
        Save Gate：套餐标签／品牌或型号／数量或MOQ／交易地点硬挡；其余缺项可存并标「资料不完整」。
      </p>
      <div className="party-sticky-actions">
        <button type="submit" disabled={pending} className="btn-primary">
          {pending ? "建立中…" : "建立货源"}
        </button>
      </div>
    </form>
  );
}
