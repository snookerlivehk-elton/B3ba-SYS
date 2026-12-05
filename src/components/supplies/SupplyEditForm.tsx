"use client";

import { useActionState, useEffect, useState } from "react";
import type { PartyRole, SupplyOffer, SupplyStatus } from "@prisma/client";
import {
  updateSupplyAction,
  type SupplyActionState,
} from "@/app/actions/supply";
import {
  DetailPartyValue,
  DetailViewList,
  DetailViewRow,
} from "@/components/DetailView";
import { partyDetailHref } from "@/lib/trading/partyReturnNav";
import { SUPPLY_STATUS_LABELS } from "@/lib/trading/statusLabels";
import { SupplyFormFields } from "./SupplyFormFields";
import type { PartyOption } from "./PartyKeywordSelect";

const initial: SupplyActionState = {};

export function SupplyEditForm({
  offer,
  parties,
  canEdit,
  packageDefaults,
  party,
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
  party: { id: string; name: string; role: PartyRole };
}) {
  const [editing, setEditing] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [state, formAction, pending] = useActionState(updateSupplyAction, initial);

  useEffect(() => {
    if (state.ok) setEditing(false);
  }, [state]);

  if (!editing) {
    const origin = [offer.originRegion, offer.originCity]
      .filter(Boolean)
      .join(" · ");
    const delivery = [offer.deliveryRegion, offer.deliveryCity]
      .filter(Boolean)
      .join(" · ");
    const unitPrice =
      packageDefaults?.unitPriceAmount != null
        ? `${packageDefaults.unitPriceAmount} ${packageDefaults.currency || "CNY"}`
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
                  from: "supply",
                  fromId: offer.id,
                })}
              />
            }
          />
          <DetailViewRow
            label="状态"
            value={SUPPLY_STATUS_LABELS[offer.status as SupplyStatus]}
          />
          <DetailViewRow label="标题" value={offer.title} />
          <DetailViewRow label="货品形态" value={offer.goodsForm} />
          <DetailViewRow label="品牌" value={offer.brand} />
          <DetailViewRow label="型号" value={offer.model} />
          <DetailViewRow label="可售数量" value={offer.quantityAvailable} />
          <DetailViewRow label="套餐标签" value={packageDefaults?.label} />
          <DetailViewRow label="MOQ" value={packageDefaults?.moq} />
          <DetailViewRow label="单价" value={unitPrice} />
          <DetailViewRow label="货源地" value={origin || null} />
          <DetailViewRow label="交割地" value={delivery || null} />
          <DetailViewRow label="成色／状况" value={offer.goodsCondition} />
          <DetailViewRow label="模版备注" value={offer.templateNote} />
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
      <input type="hidden" name="supplyOfferId" value={offer.id} />
      <SupplyFormFields
        parties={parties}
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
