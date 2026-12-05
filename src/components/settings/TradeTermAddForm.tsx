"use client";

import { useActionState } from "react";
import {
  addTradeTermAction,
  type SettingsActionState,
} from "@/app/actions/settings";

const initial: SettingsActionState = {};

export function TradeTermAddForm() {
  const [state, formAction, pending] = useActionState(addTradeTermAction, initial);

  return (
    <form action={formAction} className="settings-currency-form">
      <label className="field">
        <span className="field__label">代码 *</span>
        <input
          name="code"
          required
          className="field__control"
          placeholder="例：LC／预付"
        />
      </label>
      <label className="field">
        <span className="field__label">中文名称 *</span>
        <input
          name="labelZh"
          required
          className="field__control"
          placeholder="信用证"
        />
      </label>
      <label className="field">
        <span className="field__label">英文名称</span>
        <input
          name="labelEn"
          className="field__control"
          placeholder="Letter of Credit"
        />
      </label>
      {state.error ? <p className="form-msg--error">{state.error}</p> : null}
      {state.ok && state.message ? (
        <p className="form-msg--ok">{state.message}</p>
      ) : null}
      <div className="party-actions">
        <button type="submit" disabled={pending} className="btn-primary">
          {pending ? "加入中…" : "加入贸易条款"}
        </button>
      </div>
    </form>
  );
}
