"use client";

import { useActionState, useEffect, useState } from "react";
import type {
  CustomerLead,
  CustomerStatus,
  PackageTag,
} from "@prisma/client";
import {
  updateCustomerAction,
  type CustomerActionState,
} from "@/app/actions/customer";
import {
  DetailPartyValue,
  DetailViewList,
  DetailViewRow,
} from "@/components/DetailView";
import type { PartyOption } from "@/components/supplies/PartyKeywordSelect";
import type { FieldLexicon } from "@/lib/trading/fieldLexicon";
import { PACKAGE_TAG_LABELS } from "@/lib/trading/packageTag";
import { partyDetailHref } from "@/lib/trading/partyReturnNav";
import { CUSTOMER_STATUS_LABELS } from "@/lib/trading/statusLabels";
import { CustomerFormFields } from "./CustomerFormFields";

const initial: CustomerActionState = {};

export function CustomerEditForm({
  lead,
  parties,
  canEdit,
  party,
  lexicon,
  currencies,
}: {
  lead: Pick<
    CustomerLead,
    | "id"
    | "recordCode"
    | "partyId"
    | "status"
    | "packageTag"
    | "title"
    | "tradeLocations"
    | "brand"
    | "model"
    | "nicLabel"
    | "paymentMethods"
    | "currencies"
    | "targetPrice"
    | "needsOfflineCollect"
    | "templateNote"
  >;
  parties: PartyOption[];
  canEdit: boolean;
  party: { id: string; name: string };
  lexicon: FieldLexicon;
  currencies: string[];
}) {
  const [editing, setEditing] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [state, formAction, pending] = useActionState(
    updateCustomerAction,
    initial,
  );

  useEffect(() => {
    if (state.ok) setEditing(false);
  }, [state]);

  if (!editing) {
    return (
      <>
        <DetailViewList>
          <DetailViewRow
            label="编号"
            value={<span className="record-code record-code--solo">{lead.recordCode}</span>}
          />
          <DetailViewRow
            label="Party"
            value={
              <DetailPartyValue
                name={party.name}
                href={partyDetailHref(party.id, {
                  from: "customer",
                  fromId: lead.id,
                })}
              />
            }
          />
          <DetailViewRow
            label="状态"
            value={CUSTOMER_STATUS_LABELS[lead.status as CustomerStatus]}
          />
          <DetailViewRow
            label="套餐标签"
            value={
              lead.packageTag
                ? PACKAGE_TAG_LABELS[lead.packageTag as PackageTag]
                : null
            }
          />
          <DetailViewRow label="标题" value={lead.title} />
          <DetailViewRow
            label="交易地点"
            value={lead.tradeLocations?.join("、") || null}
          />
          <DetailViewRow label="品牌" value={lead.brand} />
          <DetailViewRow label="型号" value={lead.model} />
          <DetailViewRow label="内存" value={lead.nicLabel} />
          <DetailViewRow
            label="付款方式"
            value={lead.paymentMethods?.join("、") || null}
          />
          <DetailViewRow
            label="币种"
            value={lead.currencies?.join("、") || null}
          />
          <DetailViewRow label="金额（目标价／万）" value={lead.targetPrice} />
          <DetailViewRow
            label="需要代收"
            value={lead.needsOfflineCollect ? "是" : "否"}
          />
          <DetailViewRow label="模版备注" value={lead.templateNote} />
        </DetailViewList>
        {state.ok && !state.error ? (
          <p className="form-msg--ok">已保存并写入更新日志</p>
        ) : null}
        {canEdit ? (
          <div className="party-actions">
            <button
              type="button"
              className="btn-primary"
              onClick={() => setEditing(true)}
            >
              编辑
            </button>
          </div>
        ) : (
          <p className="muted">唯读：无编辑权限（canEdit=false）</p>
        )}
      </>
    );
  }

  return (
    <form key={formKey} action={formAction}>
      <input type="hidden" name="customerLeadId" value={lead.id} />
      <p className="record-code-banner">
        编号 <span className="record-code record-code--solo">{lead.recordCode}</span>
        <span className="muted">（建立后不可改）</span>
      </p>
      <CustomerFormFields
        parties={parties}
        lexicon={lexicon}
        currencies={currencies}
        defaults={{
          partyId: lead.partyId,
          status: lead.status as CustomerStatus,
          packageTag: lead.packageTag,
          title: lead.title,
          tradeLocations: lead.tradeLocations,
          brand: lead.brand,
          model: lead.model,
          nicLabel: lead.nicLabel,
          paymentMethods: lead.paymentMethods,
          currencies: lead.currencies,
          targetPrice: lead.targetPrice,
          needsOfflineCollect: lead.needsOfflineCollect,
          templateNote: lead.templateNote,
        }}
      />
      {state.error ? <p className="form-msg--error">{state.error}</p> : null}
      <div className="party-actions party-actions--row">
        <button type="submit" disabled={pending} className="btn-primary">
          {pending ? "保存中…" : "保存变更"}
        </button>
        <button
          type="button"
          className="btn-secondary"
          disabled={pending}
          onClick={() => {
            setEditing(false);
            setFormKey((k) => k + 1);
          }}
        >
          取消
        </button>
      </div>
    </form>
  );
}
