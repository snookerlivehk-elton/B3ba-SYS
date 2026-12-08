"use client";

import type { CustomerStatus, PackageTag } from "@prisma/client";
import { CUSTOMER_STATUS_LABELS } from "@/lib/trading/statusLabels";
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
} from "@/components/supplies/PartyKeywordSelect";

export type CustomerFormDefaults = {
  partyId?: string;
  status?: CustomerStatus;
  packageTag?: PackageTag | null;
  title?: string | null;
  tradeLocations?: string[];
  brand?: string | null;
  model?: string | null;
  nicLabel?: string | null;
  paymentMethods?: string[];
  currencies?: string[];
  targetPrice?: number | null;
  needsOfflineCollect?: boolean | null;
  templateNote?: string | null;
};

export function CustomerFormFields({
  parties,
  defaults,
  lexicon,
  currencies = ["CNY", "HKD", "USD", "USDT"],
  readOnly = false,
}: {
  parties: PartyOption[];
  defaults?: CustomerFormDefaults;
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
          defaultValue={defaults?.status ?? "GENERAL"}
          className="field__control"
        >
          {(Object.keys(CUSTOMER_STATUS_LABELS) as CustomerStatus[]).map(
            (s) => (
              <option key={s} value={s}>
                {CUSTOMER_STATUS_LABELS[s]}
              </option>
            ),
          )}
        </select>
      </label>

      <label className="field">
        <span className="field__label">套餐标签（C1）*</span>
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
          placeholder="保存时按：套餐 · 品牌型号内存 · 地点"
          className="field__control"
        />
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
        label="品牌"
        listId="customer-brand-list"
        options={lex.brands}
        defaultValue={defaults?.brand}
        readOnly={readOnly}
        hint="默认「无指定」＝匹配通配；可点选历史或自填"
      />
      <HistorySuggestField
        name="model"
        label="型号"
        listId="customer-model-list"
        options={lex.models}
        defaultValue={defaults?.model}
        readOnly={readOnly}
      />
      <HistorySuggestField
        name="nicLabel"
        label="内存"
        listId="customer-nic-list"
        options={lex.nicLabels}
        defaultValue={defaults?.nicLabel}
        placeholder="例：3T／4T；默认无指定"
        readOnly={readOnly}
      />

      <MultiCheckField
        name="paymentMethods"
        label="付款方式"
        options={lex.paymentMethods}
        defaults={defaults?.paymentMethods}
        readOnly={readOnly}
      />

      <MultiCheckField
        name="currencies"
        label="币种"
        options={currencies}
        defaults={
          defaults?.currencies?.length ? defaults.currencies : ["CNY"]
        }
        readOnly={readOnly}
      />

      <label className="field">
        <span className="field__label">金额（目标价／万）</span>
        <input
          name="targetPrice"
          type="number"
          step="any"
          min="0"
          inputMode="decimal"
          readOnly={readOnly}
          defaultValue={defaults?.targetPrice ?? ""}
          placeholder="缺则标资料不完整"
          className="field__control"
        />
      </label>

      <fieldset className="supply-fieldset">
        <legend className="supply-fieldset__legend">需要代收</legend>
        <div className="chip-check-grid">
          <label className="chip-check">
            <input
              type="radio"
              name="needsOfflineCollect"
              value="Y"
              defaultChecked={defaults?.needsOfflineCollect === true}
              disabled={readOnly}
            />
            <span>是</span>
          </label>
          <label className="chip-check">
            <input
              type="radio"
              name="needsOfflineCollect"
              value="N"
              defaultChecked={defaults?.needsOfflineCollect !== true}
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
