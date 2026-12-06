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

function traceBrowser(form: HTMLFormElement, step: "browser_click" | "browser_submit") {
  const fields: Record<string, string[]> = {};
  for (const [key, value] of new FormData(form).entries()) {
    const text =
      typeof value === "string"
        ? value
        : `[file ${value.name} ${value.size}b ${value.type}]`;
    const clipped = text.length > 180 ? `${text.slice(0, 180)}…` : text;
    (fields[key] ??= []).push(clipped);
  }
  const invalid = [...form.querySelectorAll(":invalid")].map((node) => {
    const field = node as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
    return { name: field.name, message: field.validationMessage };
  });
  void fetch("/api/debug/supply-create", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      step,
      valid: form.checkValidity(),
      invalid,
      fields,
    }),
    keepalive: true,
  }).catch(() => undefined);
}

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
    <form
      action={formAction}
      onSubmit={(event) => {
        traceBrowser(event.currentTarget, "browser_submit");
      }}
    >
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
        <button
          type="submit"
          disabled={pending}
          className="btn-primary"
          onClick={(event) => {
            const form = event.currentTarget.form;
            if (form) traceBrowser(form, "browser_click");
          }}
        >
          {pending ? "建立中…" : "建立货源"}
        </button>
      </div>
    </form>
  );
}
