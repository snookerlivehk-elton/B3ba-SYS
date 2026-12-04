"use client";

import { useActionState } from "react";
import type { CustomerLead, CustomerStatus } from "@prisma/client";
import {
  updateCustomerAction,
  type CustomerActionState,
} from "@/app/actions/customer";
import { CustomerFormFields } from "./CustomerFormFields";
import type { PartyOption } from "@/components/supplies/PartyKeywordSelect";

const initial: CustomerActionState = {};

export function CustomerEditForm({
  lead,
  parties,
  canEdit,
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
}) {
  const [state, formAction, pending] = useActionState(
    updateCustomerAction,
    initial,
  );

  return (
    <form action={formAction}>
      <input type="hidden" name="customerLeadId" value={lead.id} />
      <CustomerFormFields
        parties={parties}
        readOnly={!canEdit}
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
      {state.ok && !state.error ? (
        <p className="form-msg--ok">已保存并写入更新日志</p>
      ) : null}
      {canEdit ? (
        <div className="party-actions">
          <button type="submit" disabled={pending} className="btn-primary">
            {pending ? "保存中…" : "保存变更"}
          </button>
        </div>
      ) : (
        <p className="muted">唯读：无编辑权限（canEdit=false）</p>
      )}
    </form>
  );
}
