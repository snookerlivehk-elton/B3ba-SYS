"use client";

import { useActionState } from "react";
import {
  createDealAction,
  type DealActionState,
} from "@/app/actions/deal";

export type DealCreateSupplyOption = {
  id: string;
  label: string;
};

export type DealCreateCustomerOption = {
  id: string;
  label: string;
};

const initial: DealActionState = {};

export function DealCreateForm({
  mode,
  supplies,
  customers,
  fixedSupplyId,
  fixedCustomerId,
}: {
  mode: "from-supply" | "from-customer";
  supplies: DealCreateSupplyOption[];
  customers: DealCreateCustomerOption[];
  fixedSupplyId?: string;
  fixedCustomerId?: string;
}) {
  const [state, formAction, pending] = useActionState(createDealAction, initial);

  return (
    <form action={formAction} className="deal-create-form">
      {mode === "from-supply" && fixedSupplyId ? (
        <>
          <input type="hidden" name="supplyOfferId" value={fixedSupplyId} />
          <p className="deal-create-fixed">
            货源已选定
            {supplies[0] ? `：${supplies[0].label}` : null}
          </p>
        </>
      ) : (
        <label className="field">
          <span className="field__label">货源（必选）</span>
          <select
            name="supplyOfferId"
            required
            className="field__control"
            defaultValue={fixedSupplyId ?? ""}
          >
            <option value="" disabled>
              选择货源…
            </option>
            {supplies.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
      )}

      <fieldset className="note-tag-fieldset deal-customer-fieldset">
        <legend className="field__label">客源（可多选 · 至少一位）</legend>
        {customers.length === 0 ? (
          <p className="muted">尚无可选客源。</p>
        ) : (
          <ul className="deal-multi-list">
            {customers.map((c) => {
              const locked = Boolean(
                fixedCustomerId && c.id === fixedCustomerId,
              );
              return (
                <li key={c.id}>
                  <label className="field field--check deal-multi-item">
                    {locked ? (
                      <>
                        <input
                          type="checkbox"
                          defaultChecked
                          disabled
                          aria-label={`${c.label}（已选）`}
                        />
                        <input
                          type="hidden"
                          name="customerLeadIds"
                          value={c.id}
                        />
                      </>
                    ) : (
                      <input
                        type="checkbox"
                        name="customerLeadIds"
                        value={c.id}
                      />
                    )}
                    <span className="field__label">
                      {c.label}
                      {locked ? "（已选）" : null}
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        )}
      </fieldset>

      <p className="muted" style={{ fontSize: "0.85rem", marginBottom: "0.75rem" }}>
        新建洽谈状态为「继续」。建立后可在洽谈页写日志并同步到关联货／客。
      </p>

      {state.error ? <p className="form-msg--error">{state.error}</p> : null}

      <div className="party-sticky-actions">
        <button
          type="submit"
          disabled={pending || customers.length === 0}
          className="btn-primary"
        >
          {pending ? "建立中…" : "建立洽谈"}
        </button>
      </div>
    </form>
  );
}
