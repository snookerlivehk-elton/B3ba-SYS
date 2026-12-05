"use client";

import { useActionState, useCallback } from "react";
import {
  createDealAction,
  type DealActionState,
} from "@/app/actions/deal";
import {
  searchDealCustomersAction,
  searchDealSuppliesAction,
} from "@/app/actions/dealSearch";
import type { DealSearchOption } from "@/lib/trading/dealSearch";
import {
  DealKeywordMultiPicker,
  DealKeywordSinglePicker,
} from "./DealKeywordPicker";

const initial: DealActionState = {};

export function DealCreateForm({
  mode,
  fixedSupply,
  fixedCustomer,
  fromCustomerId,
}: {
  mode: "from-supply" | "from-customer";
  fixedSupply?: DealSearchOption | null;
  fixedCustomer?: DealSearchOption | null;
  /** When creating from a customer page, multi-create returns to that hub. */
  fromCustomerId?: string;
}) {
  const [state, formAction, pending] = useActionState(createDealAction, initial);

  const searchCustomers = useCallback(
    (query: string) => searchDealCustomersAction(query),
    [],
  );
  const searchSupplies = useCallback(
    (query: string) => searchDealSuppliesAction(query),
    [],
  );

  return (
    <form action={formAction} className="deal-create-form">
      {fromCustomerId ? (
        <input type="hidden" name="fromCustomerId" value={fromCustomerId} />
      ) : null}
      {mode === "from-supply" && fixedSupply ? (
        <>
          <input type="hidden" name="supplyOfferId" value={fixedSupply.id} />
          <p className="deal-create-fixed">货源已选定：{fixedSupply.label}</p>
        </>
      ) : (
        <DealKeywordSinglePicker
          name="supplyOfferId"
          label="货源（必选）"
          search={searchSupplies}
          placeholder="关键字搜索货源标题／品牌／型号／Party…"
          initialSelected={fixedSupply ?? null}
        />
      )}

      <DealKeywordMultiPicker
        name="customerLeadIds"
        label="客源（可多选 · 每位各建一条洽谈）"
        search={searchCustomers}
        locked={fixedCustomer ? [fixedCustomer] : undefined}
        placeholder="关键字搜索客源标题／公司／Party…"
      />

      <p className="muted" style={{ fontSize: "0.85rem", marginBottom: "0.75rem" }}>
        新建洽谈状态为「继续」。多选客源时每位各建一条独立洽谈；写日志／改状态只影响该客源线，同步仅到关联货＋该客。
      </p>

      {state.error ? <p className="form-msg--error">{state.error}</p> : null}

      <div className="party-sticky-actions">
        <button type="submit" disabled={pending} className="btn-primary">
          {pending ? "建立中…" : "建立洽谈"}
        </button>
      </div>
    </form>
  );
}
