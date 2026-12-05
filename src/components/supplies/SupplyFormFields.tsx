import type { SupplyStatus } from "@prisma/client";
import { SUPPLY_STATUS_LABELS } from "@/lib/trading/statusLabels";
import {
  PartyKeywordSelect,
  type PartyOption,
} from "./PartyKeywordSelect";

export type SupplyFormDefaults = {
  partyId?: string;
  status?: SupplyStatus;
  title?: string | null;
  goodsForm?: string | null;
  brand?: string | null;
  model?: string | null;
  quantityAvailable?: number | null;
  originRegion?: string | null;
  originCity?: string | null;
  deliveryRegion?: string | null;
  deliveryCity?: string | null;
  goodsCondition?: string | null;
  templateNote?: string | null;
  packageMoq?: number | null;
  packageUnitPrice?: number | null;
  packageCurrency?: string | null;
  packageLabel?: string | null;
};

export function SupplyFormFields({
  parties,
  defaults,
  readOnly = false,
}: {
  parties: PartyOption[];
  defaults?: SupplyFormDefaults;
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
        <span className="field__label">标题</span>
        <input
          name="title"
          readOnly={readOnly}
          defaultValue={defaults?.title ?? ""}
          placeholder="例：H100 80G 现货"
          className="field__control"
        />
      </label>

      <label className="field">
        <span className="field__label">货品形态（G1）*</span>
        <input
          name="goodsForm"
          readOnly={readOnly}
          defaultValue={defaults?.goodsForm ?? ""}
          placeholder="整机／板卡／配件…"
          className="field__control"
        />
      </label>

      <div className="supply-field-row">
        <label className="field">
          <span className="field__label">品牌（G2）</span>
          <input
            name="brand"
            readOnly={readOnly}
            defaultValue={defaults?.brand ?? ""}
            className="field__control"
          />
        </label>
        <label className="field">
          <span className="field__label">型号（G2）</span>
          <input
            name="model"
            readOnly={readOnly}
            defaultValue={defaults?.model ?? ""}
            className="field__control"
          />
        </label>
      </div>
      <p className="muted" style={{ margin: "-0.35rem 0 0.85rem", fontSize: "0.8rem" }}>
        G2：品牌或型号至少一项
      </p>

      <label className="field">
        <span className="field__label">可售数量（G3）</span>
        <input
          name="quantityAvailable"
          type="number"
          step="any"
          min="0"
          readOnly={readOnly}
          defaultValue={defaults?.quantityAvailable ?? ""}
          className="field__control"
        />
      </label>

      <fieldset className="supply-fieldset">
        <legend className="supply-fieldset__legend">套餐（可选 · G3 可用 MOQ）</legend>
        <label className="field">
          <span className="field__label">套餐标签</span>
          <input
            name="packageLabel"
            readOnly={readOnly}
            defaultValue={defaults?.packageLabel ?? ""}
            placeholder="现货／远期…"
            className="field__control"
          />
        </label>
        <div className="supply-field-row">
          <label className="field">
            <span className="field__label">MOQ</span>
            <input
              name="packageMoq"
              type="number"
              step="any"
              min="0"
              readOnly={readOnly}
              defaultValue={defaults?.packageMoq ?? ""}
              className="field__control"
            />
          </label>
          <label className="field">
            <span className="field__label">单价</span>
            <input
              name="packageUnitPrice"
              type="number"
              step="any"
              min="0"
              readOnly={readOnly}
              defaultValue={defaults?.packageUnitPrice ?? ""}
              className="field__control"
            />
          </label>
        </div>
        <label className="field">
          <span className="field__label">币种</span>
          <input
            name="packageCurrency"
            readOnly={readOnly}
            defaultValue={defaults?.packageCurrency ?? "CNY"}
            className="field__control"
          />
        </label>
      </fieldset>

      <div className="supply-field-row">
        <label className="field">
          <span className="field__label">货源地区</span>
          <input
            name="originRegion"
            readOnly={readOnly}
            defaultValue={defaults?.originRegion ?? ""}
            className="field__control"
          />
        </label>
        <label className="field">
          <span className="field__label">货源城市</span>
          <input
            name="originCity"
            readOnly={readOnly}
            defaultValue={defaults?.originCity ?? ""}
            className="field__control"
          />
        </label>
      </div>

      <div className="supply-field-row">
        <label className="field">
          <span className="field__label">交割地区</span>
          <input
            name="deliveryRegion"
            readOnly={readOnly}
            defaultValue={defaults?.deliveryRegion ?? ""}
            className="field__control"
          />
        </label>
        <label className="field">
          <span className="field__label">交割城市</span>
          <input
            name="deliveryCity"
            readOnly={readOnly}
            defaultValue={defaults?.deliveryCity ?? ""}
            className="field__control"
          />
        </label>
      </div>

      <label className="field">
        <span className="field__label">成色／状况</span>
        <input
          name="goodsCondition"
          readOnly={readOnly}
          defaultValue={defaults?.goodsCondition ?? ""}
          className="field__control"
        />
      </label>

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
