"use client";

import { useActionState, useEffect, useState } from "react";
import type { CustomerLead, CustomerStatus, PartyRole } from "@prisma/client";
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
import { partyDetailHref } from "@/lib/trading/partyReturnNav";
import { CUSTOMER_STATUS_LABELS } from "@/lib/trading/statusLabels";
import { CustomerFormFields } from "./CustomerFormFields";

const initial: CustomerActionState = {};

export function CustomerEditForm({
  lead,
  parties,
  canEdit,
  party,
}: {
  lead: Pick<
    CustomerLead,
    | "id"
    | "partyId"
    | "status"
    | "title"
    | "companyName"
    | "contactName"
    | "contactPhone"
    | "contactEmail"
    | "quantityMin"
    | "quantityMax"
    | "targetPrice"
    | "currency"
    | "templateNote"
  >;
  parties: PartyOption[];
  canEdit: boolean;
  party: { id: string; name: string; role: PartyRole };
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
    const qty =
      lead.quantityMin != null || lead.quantityMax != null
        ? `${lead.quantityMin ?? "—"} – ${lead.quantityMax ?? "—"}`
        : null;
    const price =
      lead.targetPrice != null
        ? `${lead.targetPrice} ${lead.currency || "CNY"}`
        : null;

    return (
      <>
        <DetailViewList>
          <DetailViewRow
            label="Party"
            value={
              <DetailPartyValue
                name={party.name}
                role={party.role}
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
          <DetailViewRow label="标题" value={lead.title} />
          <DetailViewRow label="公司名" value={lead.companyName} />
          <DetailViewRow label="联络人" value={lead.contactName} />
          <DetailViewRow label="电话" value={lead.contactPhone} />
          <DetailViewRow label="电邮" value={lead.contactEmail} />
          <DetailViewRow label="数量" value={qty} />
          <DetailViewRow label="目标价" value={price} />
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
      <CustomerFormFields
        parties={parties}
        defaults={{
          partyId: lead.partyId,
          status: lead.status as CustomerStatus,
          title: lead.title,
          companyName: lead.companyName,
          contactName: lead.contactName,
          contactPhone: lead.contactPhone,
          contactEmail: lead.contactEmail,
          quantityMin: lead.quantityMin,
          quantityMax: lead.quantityMax,
          targetPrice: lead.targetPrice,
          currency: lead.currency,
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
