"use client";

import type { PackageTag, SupplyStatus } from "@prisma/client";
import { SUPPLY_STATUS_LABELS } from "@/lib/trading/statusLabels";
import {
  PACKAGE_TAG_LABELS,
  PACKAGE_TAG_OPTIONS,
} from "@/lib/trading/packageTag";
import type { FieldLexicon } from "@/lib/trading/fieldLexicon";
import { emptyFieldLexicon } from "@/lib/trading/fieldLexicon";
import { MultiCheckField } from "@/components/forms/MultiCheckField";
import { HistorySuggestField } from "@/components/forms/HistorySuggestField";
import {
  PartyKeywordSelect,
  type PartyOption,
} from "./PartyKeywordSelect";

export type SupplyFormDefaults = {
  partyId?: string;
  status?: SupplyStatus;
  packageTag?: PackageTag | null;
  title?: string | null;
  tradeLocations?: string[];
  brand?: string | null;
  model?: string | null;
  nicLabel?: string | null;
  quantityAvailable?: number | null;
  moq?: number | null;
  paymentMethods?: string[];
  currency?: string | null;
  costMin?: number | null;
  costMax?: number | null;
  quoteMin?: number | null;
  quoteMax?: number | null;
  offlineCollect?: boolean | null;
  templateNote?: string | null;
};

export function SupplyFormFields({
  parties,
  defaults,
  lexicon,
  currencies = ["CNY", "HKD", "USD", "USDT"],
  readOnly = false,
}: {
  parties: PartyOption[];
  defaults?: SupplyFormDefaults;
  lexicon?: FieldLexicon;
  currencies?: string[];
  readOnly?: boolean;
}) {
  const lex = lexicon ?? emptyFieldLexicon();

  return (
    <>
      <PartyKeywordSelect
        parties={parties}
        defaultPartyId={defaults?.partyId}
        readOnly={readOnly}
      />

      <label className="field">
        <span className="field__label">状态 *</span>
        <select
          name="status"
          required
          disabled={readOnly}
          defaultValue={defaults?.status ?? "CURRENT"}
          className="field__control"
        >
          {(Object.keys(SUPPLY_STATUS_LABELS) as SupplyStatus[]).map((s) => (
            <option key={s} value={s}>
              {SUPPLY_STATUS_LABELS[s]}
            </option>
          ))}
        </select>
      </label>

      <label className="field">
        <span className="field__label">套餐标签（G1）*</span>
        <select
          name="packageTag"
          required
          disabled={readOnly}
          defaultValue={defaults?.packageTag ?? ""}
          className="field__control"
        >
          <option value="" disabled>
            现货／期货
          </option>
          {PACKAGE_TAG_OPTIONS.map((tag) => (
            <option key={tag} value={tag}>
              {PACKAGE_TAG_LABELS[tag]}
            </option>
          ))}
        </select>
      </label>

      <label className="field">
        <span className="field__label">标题（自动）</span>
        <input
          name="title"
          readOnly
          defaultValue={defaults?.title ?? ""}
          placeholder="保存时按：套餐 · 品牌型号内存 · 地点 · 原单价"
          className="field__control"
        />
        <span className="muted" style={{ fontSize: "0.78rem" }}>
          标题自动生成；无需手填
        </span>
      </label>

      <MultiCheckField
        name="tradeLocations"
        label="交易地点"
        requiredHint="*"
        options={lex.tradeLocations}
        defaults={defaults?.tradeLocations}
        readOnly={readOnly}
      />

      <HistorySuggestField
        name="brand"
        label="品牌（G2）"
        listId="supply-brand-list"
        options={lex.brands}
        defaultValue={defaults?.brand}
        readOnly={readOnly}
        hint="G2：品牌或型号至少一项"
      />
      <HistorySuggestField
        name="model"
        label="型号（G2）"
        listId="supply-model-list"
        options={lex.models}
        defaultValue={defaults?.model}
        readOnly={readOnly}
      />
      <HistorySuggestField
        name="nicLabel"
        label="内存"
        listId="supply-nic-list"
        options={lex.nicLabels}
        defaultValue={defaults?.nicLabel}
        placeholder="例：3T／4T"
        readOnly={readOnly}
      />

      <label className="field">
        <span className="field__label">可售数量（G3）</span>
        <input
          name="quantityAvailable"
          type="number"
          step="any"
          min="0"
          inputMode="decimal"
          readOnly={readOnly}
          defaultValue={defaults?.quantityAvailable ?? ""}
          className="field__control"
        />
      </label>

      <label className="field">
        <span className="field__label">MOQ（G3）</span>
        <input
          name="moq"
          type="number"
          step="any"
          min="0"
          inputMode="decimal"
          readOnly={readOnly}
          defaultValue={defaults?.moq ?? ""}
          className="field__control"
        />
      </label>
      <p className="muted" style={{ margin: "-0.35rem 0 0.85rem", fontSize: "0.8rem" }}>
        G3：可售数量 &gt; 0 或 MOQ &gt; 0
      </p>

      <MultiCheckField
        name="paymentMethods"
        label="付款方式"
        options={lex.paymentMethods}
        defaults={defaults?.paymentMethods}
        readOnly={readOnly}
      />

      <label className="field">
        <span className="field__label">币种</span>
        <select
          name="currency"
          disabled={readOnly}
          defaultValue={defaults?.currency ?? "CNY"}
          className="field__control"
        >
          {currencies.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </label>

      <div className="field">
        <span className="field__label">成本（万）</span>
        <div className="supply-field-row supply-field-row--range">
          <input
            name="costMin"
            type="number"
            step="any"
            min="0"
            inputMode="decimal"
            readOnly={readOnly}
            defaultValue={defaults?.costMin ?? ""}
            placeholder="最低"
            className="field__control"
            aria-label="成本最低价（万）"
          />
          <span className="supply-range-sep" aria-hidden>
            –
          </span>
          <input
            name="costMax"
            type="number"
            step="any"
            min="0"
            inputMode="decimal"
            readOnly={readOnly}
            defaultValue={defaults?.costMax ?? ""}
            placeholder="最高"
            className="field__control"
            aria-label="成本最高价（万）"
          />
        </div>
      </div>

      <div className="field">
        <span className="field__label">原单价（quote）（万）</span>
        <div className="supply-field-row supply-field-row--range">
          <input
            name="quoteMin"
            type="number"
            step="any"
            min="0"
            inputMode="decimal"
            readOnly={readOnly}
            defaultValue={defaults?.quoteMin ?? ""}
            placeholder="最低"
            className="field__control"
            aria-label="原单价最低价（万）"
          />
          <span className="supply-range-sep" aria-hidden>
            –
          </span>
          <input
            name="quoteMax"
            type="number"
            step="any"
            min="0"
            inputMode="decimal"
            readOnly={readOnly}
            defaultValue={defaults?.quoteMax ?? ""}
            placeholder="最高"
            className="field__control"
            aria-label="原单价最高价（万）"
          />
        </div>
      </div>

      <fieldset className="supply-fieldset">
        <legend className="supply-fieldset__legend">可代收</legend>
        <div className="chip-check-grid">
          <label className="chip-check">
            <input
              type="radio"
              name="offlineCollect"
              value="Y"
              defaultChecked={defaults?.offlineCollect === true}
              disabled={readOnly}
            />
            <span>是</span>
          </label>
          <label className="chip-check">
            <input
              type="radio"
              name="offlineCollect"
              value="N"
              defaultChecked={defaults?.offlineCollect !== true}
              disabled={readOnly}
            />
            <span>否</span>
          </label>
        </div>
      </fieldset>

      <label className="field">
        <span className="field__label">模版备注</span>
        <textarea
          name="templateNote"
          readOnly={readOnly}
          defaultValue={defaults?.templateNote ?? ""}
          rows={3}
          placeholder="属模版本体；变更记「模版备注 : 旧 -> 新」"
          className="field__control"
        />
      </label>
    </>
  );
}
