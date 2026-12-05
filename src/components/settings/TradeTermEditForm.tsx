"use client";

import { useActionState } from "react";
import {
  deactivateTradeTermAction,
  updateTradeTermAction,
  type SettingsActionState,
} from "@/app/actions/settings";

const initial: SettingsActionState = {};

export function TradeTermEditForm({
  term,
}: {
  term: {
    id: string;
    code: string;
    labelZh: string;
    labelEn: string | null;
  };
}) {
  const [updateState, updateAction, updatePending] = useActionState(
    updateTradeTermAction,
    initial,
  );
  const [deactivateState, deactivateAction, deactivatePending] = useActionState(
    deactivateTradeTermAction,
    initial,
  );

  const error = updateState.error || deactivateState.error;
  const message =
    (updateState.ok && updateState.message) ||
    (deactivateState.ok && deactivateState.message);

  return (
    <li className="settings-dict-item settings-dict-item--editable">
      <form action={updateAction} className="settings-term-edit">
        <input type="hidden" name="termId" value={term.id} />
        <div className="settings-term-edit__row">
          <strong className="settings-term-edit__code">{term.code}</strong>
          <label className="field settings-term-edit__field">
            <span className="field__label">中文</span>
            <input
              name="labelZh"
              required
              className="field__control"
              defaultValue={term.labelZh}
            />
          </label>
          <label className="field settings-term-edit__field">
            <span className="field__label">英文</span>
            <input
              name="labelEn"
              className="field__control"
              defaultValue={term.labelEn ?? ""}
            />
          </label>
        </div>
        <div className="party-actions settings-term-edit__actions">
          <button
            type="submit"
            disabled={updatePending || deactivatePending}
            className="btn-primary btn-primary--inline"
          >
            {updatePending ? "储存中…" : "储存"}
          </button>
        </div>
      </form>
      <form action={deactivateAction} className="settings-term-deactivate">
        <input type="hidden" name="termId" value={term.id} />
        <button
          type="submit"
          disabled={updatePending || deactivatePending}
          className="btn-secondary btn-secondary--compact"
        >
          {deactivatePending ? "停用中…" : "停用"}
        </button>
      </form>
      {error ? <p className="form-msg--error">{error}</p> : null}
      {message ? <p className="form-msg--ok">{message}</p> : null}
    </li>
  );
}
