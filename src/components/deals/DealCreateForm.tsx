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
import { DealKeywordMultiPicker } from "./DealKeywordPicker";

const initial: DealActionState = {};

export function DealCreateForm({
  mode,
  fixedSupply,
  fixedCustomer,
  fromCustomerId,
}: {
  mode: "from-supply" | "from-customer" | "pair";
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
    <form action={formAction} className="deal-create-form form-with-fixed-cta">
      {fromCustomerId ? (
        <input type="hidden" name="fromCustomerId" value={fromCustomerId} />
      ) : null}

      {mode === "pair" && fixedSupply && fixedCustomer ? (
        <>
          <input type="hidden" name="supplyOfferIds" value={fixedSupply.id} />
          <input
            type="hidden"
            name="customerLeadIds"
            value={fixedCustomer.id}
          />
          <p className="deal-create-fixed">
            货源已选定：{fixedSupply.label}
            {fixedSupply.meta ? ` · ${fixedSupply.meta}` : ""}
          </p>
          <p className="deal-create-fixed">
            客源已选定：{fixedCustomer.label}
            {fixedCustomer.meta ? ` · ${fixedCustomer.meta}` : ""}
          </p>
          <p
            className="muted"
            style={{ fontSize: "0.85rem", marginBottom: "0.75rem" }}
          >
            来自推荐匹配。新建状态为「继续」；建立后进入该洽谈详情。
          </p>
        </>
      ) : null}

      {mode === "from-supply" && fixedSupply ? (
        <>
          <input type="hidden" name="supplyOfferIds" value={fixedSupply.id} />
          <p className="deal-create-fixed">货源已选定：{fixedSupply.label}</p>
          <DealKeywordMultiPicker
            name="customerLeadIds"
            label="客源（可多选 · 每位各建一条洽谈）"
            search={searchCustomers}
            placeholder="关键字搜索客源标题／公司／Party…"
            emptyHint="尚未选择客源。每位客源将建立一条独立洽谈。"
          />
          <p
            className="muted"
            style={{ fontSize: "0.85rem", marginBottom: "0.75rem" }}
          >
            新建状态为「继续」。一货 × N 客 → N 条独立洽谈；写日志／改状态只影响该客源线，同步仅到关联货＋该客。
          </p>
        </>
      ) : null}

      {mode === "from-customer" && fixedCustomer ? (
        <>
          <input
            type="hidden"
            name="customerLeadIds"
            value={fixedCustomer.id}
          />
          <p className="deal-create-fixed">
            客源已选定：{fixedCustomer.label}
            {fixedCustomer.meta ? ` · ${fixedCustomer.meta}` : ""}
          </p>
          <DealKeywordMultiPicker
            name="supplyOfferIds"
            label="货源（可多选 · 每货各建一条洽谈）"
            search={searchSupplies}
            placeholder="关键字搜索货源标题／品牌／型号／Party…"
            emptyHint="尚未选择货源。每笔货源将建立一条独立洽谈。"
          />
          <p
            className="muted"
            style={{ fontSize: "0.85rem", marginBottom: "0.75rem" }}
          >
            新建状态为「继续」。M 货 × 一客 → M 条独立洽谈；写日志／改状态只影响该货×客线，同步仅到关联货＋该客。
          </p>
        </>
      ) : null}

      {state.error ? <p className="form-msg--error">{state.error}</p> : null}

      <div className="party-sticky-actions">
        <button type="submit" disabled={pending} className="btn-primary">
          {pending ? "建立中…" : "建立洽谈"}
        </button>
      </div>
    </form>
  );
}
