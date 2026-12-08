"use client";

import { useActionState } from "react";
import {
  createCustomerAction,
  type CustomerActionState,
} from "@/app/actions/customer";
import type { FieldLexicon } from "@/lib/trading/fieldLexicon";
import type { PartyOption } from "@/components/supplies/PartyKeywordSelect";
import { CustomerAiAssistShell } from "./CustomerAiAssistShell";
import { CustomerFormFields } from "./CustomerFormFields";

const initial: CustomerActionState = {};

export function CustomerCreateForm({
  parties,
  lexicon,
  currencies,
}: {
  parties: PartyOption[];
  lexicon: FieldLexicon;
  currencies: string[];
}) {
  const [state, formAction, pending] = useActionState(
    createCustomerAction,
    initial,
  );

  return (
    <form action={formAction} className="form-with-fixed-cta">
      <CustomerAiAssistShell />
      <CustomerFormFields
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
        硬挡：套餐标签 + 交易地点；品牌／型号／内存 等缺项可存并标「资料不完整」。标题自动生成。
      </p>
      <div className="party-sticky-actions">
        <button type="submit" disabled={pending} className="btn-primary">
          {pending ? "建立中…" : "建立客源"}
        </button>
      </div>
    </form>
  );
}
