import type { CustomerStatus } from "@prisma/client";
import { CUSTOMER_STATUS_LABELS } from "@/lib/trading/statusLabels";
import {
  PartyKeywordSelect,
  type PartyOption,
} from "@/components/supplies/PartyKeywordSelect";

export type CustomerFormDefaults = {
  partyId?: string;
  status?: CustomerStatus;
  title?: string | null;
  companyName?: string | null;
  contactName?: string | null;
  contactPhone?: string | null;
  contactEmail?: string | null;
  quantityMin?: number | null;
  quantityMax?: number | null;
  targetPrice?: number | null;
  currency?: string | null;
  templateNote?: string | null;
};

export function CustomerFormFields({
  parties,
  defaults,
  readOnly = false,
}: {
  parties: PartyOption[];
  defaults?: CustomerFormDefaults;
  readOnly?: boolean;
}) {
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
        <span className="field__label">标题（C1）*</span>
        <input
          name="title"
          required
          readOnly={readOnly}
          defaultValue={defaults?.title ?? ""}
          placeholder="例：采购 H100 8 卡"
          className="field__control"
        />
      </label>

      <label className="field">
        <span className="field__label">公司名</span>
        <input
          name="companyName"
          readOnly={readOnly}
          defaultValue={defaults?.companyName ?? ""}
          className="field__control"
        />
      </label>

      <label className="field">
        <span className="field__label">联络人</span>
        <input
          name="contactName"
          readOnly={readOnly}
          defaultValue={defaults?.contactName ?? ""}
          className="field__control"
        />
      </label>

      <div className="supply-field-row">
        <label className="field">
          <span className="field__label">电话</span>
          <input
            name="contactPhone"
            readOnly={readOnly}
            defaultValue={defaults?.contactPhone ?? ""}
            className="field__control"
          />
        </label>
        <label className="field">
          <span className="field__label">电邮</span>
          <input
            name="contactEmail"
            type="email"
            readOnly={readOnly}
            defaultValue={defaults?.contactEmail ?? ""}
            className="field__control"
          />
        </label>
      </div>
      <p className="muted" style={{ margin: "-0.35rem 0 0.85rem", fontSize: "0.8rem" }}>
        缺公司／联络／数量／目标价可存，标「资料不完整」（无 §5.2b 硬档）
      </p>

      <div className="supply-field-row">
        <label className="field">
          <span className="field__label">数量下限</span>
          <input
            name="quantityMin"
            type="number"
            step="any"
            min="0"
            readOnly={readOnly}
            defaultValue={defaults?.quantityMin ?? ""}
            className="field__control"
          />
        </label>
        <label className="field">
          <span className="field__label">数量上限</span>
          <input
            name="quantityMax"
            type="number"
            step="any"
            min="0"
            readOnly={readOnly}
            defaultValue={defaults?.quantityMax ?? ""}
            className="field__control"
          />
        </label>
      </div>

      <div className="supply-field-row">
        <label className="field">
          <span className="field__label">目标价</span>
          <input
            name="targetPrice"
            type="number"
            step="any"
            min="0"
            readOnly={readOnly}
            defaultValue={defaults?.targetPrice ?? ""}
            className="field__control"
          />
        </label>
        <label className="field">
          <span className="field__label">币种</span>
          <input
            name="currency"
            readOnly={readOnly}
            defaultValue={defaults?.currency ?? "CNY"}
            className="field__control"
          />
        </label>
      </div>

      <label className="field">
        <span className="field__label">模版备注</span>
        <textarea
          name="templateNote"
          readOnly={readOnly}
          defaultValue={defaults?.templateNote ?? ""}
          rows={3}
          placeholder="属模版本体；变更记「模版备注 : 旧 -> 新」，不另开时间轴日志"
          className="field__control"
        />
      </label>
    </>
  );
}
