"use client";

import { useActionState, useEffect, useState } from "react";
import type { PackageTag, SupplyOffer, SupplyStatus } from "@prisma/client";
import {
  updateSupplyAction,
  type SupplyActionState,
} from "@/app/actions/supply";
import {
  DetailPartyValue,
  DetailViewList,
  DetailViewRow,
} from "@/components/DetailView";
import type { FieldLexicon } from "@/lib/trading/fieldLexicon";
import { PACKAGE_TAG_LABELS } from "@/lib/trading/packageTag";
import { partyDetailHref } from "@/lib/trading/partyReturnNav";
import { formatPriceRangeWan } from "@/lib/trading/supplyFields";
import { SUPPLY_STATUS_LABELS } from "@/lib/trading/statusLabels";
import { SupplyFormFields } from "./SupplyFormFields";
import type { PartyOption } from "./PartyKeywordSelect";

const initial: SupplyActionState = {};

export function SupplyEditForm({
  offer,
  parties,
  canEdit,
  party,
  lexicon,
  currencies,
}: {
  offer: Pick<
    SupplyOffer,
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
    | "quantityAvailable"
    | "moq"
    | "paymentMethods"
    | "currencies"
    | "costMin"
    | "costMax"
    | "quoteMin"
    | "quoteMax"
    | "offlineCollect"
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
  const [state, formAction, pending] = useActionState(updateSupplyAction, initial);

  useEffect(() => {
    if (state.ok) setEditing(false);
  }, [state]);

  if (!editing) {
    const currencyLabel = offer.currencies?.join("、") || "CNY";
    const quote = formatPriceRangeWan(
      offer.quoteMin,
      offer.quoteMax,
      currencyLabel,
    );
    const cost = formatPriceRangeWan(
      offer.costMin,
      offer.costMax,
      currencyLabel,
    );

    return (
      <>
        <DetailViewList>
          <DetailViewRow
            label="编号"
            value={<span className="record-code record-code--solo">{offer.recordCode}</span>}
          />
          <DetailViewRow
            label="Party"
            value={
              <DetailPartyValue
                name={party.name}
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
          <DetailViewRow
            label="套餐标签"
            value={
              offer.packageTag
                ? PACKAGE_TAG_LABELS[offer.packageTag as PackageTag]
                : null
            }
          />
          <DetailViewRow label="标题" value={offer.title} />
          <DetailViewRow
            label="交易地点"
            value={offer.tradeLocations?.join("、") || null}
          />
          <DetailViewRow label="品牌" value={offer.brand} />
          <DetailViewRow label="型号" value={offer.model} />
          <DetailViewRow label="内存" value={offer.nicLabel} />
          <DetailViewRow label="可售数量" value={offer.quantityAvailable} />
          <DetailViewRow label="MOQ" value={offer.moq} />
          <DetailViewRow
            label="付款方式"
            value={offer.paymentMethods?.join("、") || null}
          />
          <DetailViewRow
            label="币种"
            value={offer.currencies?.join("、") || null}
          />
          <DetailViewRow label="成本（万）" value={cost} />
          <DetailViewRow label="原单价（万）" value={quote} />
          <DetailViewRow
            label="可代收"
            value={offer.offlineCollect ? "是" : "否"}
          />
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
      <p className="record-code-banner">
        编号 <span className="record-code record-code--solo">{offer.recordCode}</span>
        <span className="muted">（建立后不可改）</span>
      </p>
      <SupplyFormFields
        parties={parties}
        lexicon={lexicon}
        currencies={currencies}
        defaults={{
          partyId: offer.partyId,
          status: offer.status as SupplyStatus,
          packageTag: offer.packageTag,
          title: offer.title,
          tradeLocations: offer.tradeLocations,
          brand: offer.brand,
          model: offer.model,
          nicLabel: offer.nicLabel,
          quantityAvailable: offer.quantityAvailable,
          moq: offer.moq,
          paymentMethods: offer.paymentMethods,
          currencies: offer.currencies,
          costMin: offer.costMin,
          costMax: offer.costMax,
          quoteMin: offer.quoteMin,
          quoteMax: offer.quoteMax,
          offlineCollect: offer.offlineCollect,
          templateNote: offer.templateNote,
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
