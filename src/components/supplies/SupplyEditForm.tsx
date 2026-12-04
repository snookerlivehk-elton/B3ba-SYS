"use client";

import { useActionState } from "react";
import type { SupplyOffer, SupplyStatus } from "@prisma/client";
import {
  updateSupplyAction,
  type SupplyActionState,
} from "@/app/actions/supply";
import { SupplyFormFields } from "./SupplyFormFields";
import type { PartyOption } from "./PartyKeywordSelect";

const initial: SupplyActionState = {};

export function SupplyEditForm({
  offer,
  parties,
  canEdit,
  packageDefaults,
}: {
  offer: Pick<
    SupplyOffer,
    | "id"
    | "partyId"
    | "status"
    | "title"
    | "goodsForm"
    | "brand"
    | "model"
    | "quantityAvailable"
    | "originRegion"
    | "originCity"
    | "deliveryRegion"
    | "deliveryCity"
    | "goodsCondition"
    | "templateNote"
  >;
  parties: PartyOption[];
  canEdit: boolean;
  packageDefaults?: {
    moq?: number | null;
    unitPriceAmount?: number | null;
    currency?: string | null;
    label?: string | null;
  };
}) {
  const [state, formAction, pending] = useActionState(updateSupplyAction, initial);

  return (
    <form action={formAction}>
      <input type="hidden" name="supplyOfferId" value={offer.id} />
      <SupplyFormFields
        parties={parties}
        readOnly={!canEdit}
        defaults={{
          partyId: offer.partyId,
          status: offer.status as SupplyStatus,
          title: offer.title,
          goodsForm: offer.goodsForm,
          brand: offer.brand,
          model: offer.model,
          quantityAvailable: offer.quantityAvailable,
          originRegion: offer.originRegion,
          originCity: offer.originCity,
          deliveryRegion: offer.deliveryRegion,
          deliveryCity: offer.deliveryCity,
          goodsCondition: offer.goodsCondition,
          templateNote: offer.templateNote,
          packageMoq: packageDefaults?.moq,
          packageUnitPrice: packageDefaults?.unitPriceAmount,
          packageCurrency: packageDefaults?.currency,
          packageLabel: packageDefaults?.label,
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
