import type { SupplyOffer, SupplyStatus } from "@prisma/client";
import { SUPPLY_STATUS_LABELS } from "./statusLabels";
import { normalizeOptionalText } from "./partyFields";
import { displayLogValue, formatFieldDiffTitle } from "./logDiffFormat";

export const SUPPLY_EDITABLE_FIELDS = [
  "partyId",
  "status",
  "title",
  "goodsForm",
  "brand",
  "model",
  "quantityAvailable",
  "originRegion",
  "originCity",
  "deliveryRegion",
  "deliveryCity",
  "goodsCondition",
  "templateNote",
] as const;

export type SupplyEditableField = (typeof SUPPLY_EDITABLE_FIELDS)[number];

export type SupplyEditableValues = {
  partyId: string;
  status: SupplyStatus;
  title: string | null;
  goodsForm: string | null;
  brand: string | null;
  model: string | null;
  quantityAvailable: number | null;
  originRegion: string | null;
  originCity: string | null;
  deliveryRegion: string | null;
  deliveryCity: string | null;
  goodsCondition: string | null;
  templateNote: string | null;
};

export const SUPPLY_FIELD_LABELS: Record<SupplyEditableField, string> = {
  partyId: "Party",
  status: "状态",
  title: "标题",
  goodsForm: "货品形态",
  brand: "品牌",
  model: "型号",
  quantityAvailable: "可售数量",
  originRegion: "货源地区",
  originCity: "货源城市",
  deliveryRegion: "交割地区",
  deliveryCity: "交割城市",
  goodsCondition: "成色／状况",
  templateNote: "模版备注",
};

export type SupplyPackageFormValues = {
  moq: number | null;
  unitPriceAmount: number | null;
  currency: string;
  label: string | null;
};

export function parseSupplyStatus(value: unknown): SupplyStatus | null {
  if (
    value === "CURRENT" ||
    value === "HOT" ||
    value === "SOLD" ||
    value === "CLOSED"
  ) {
    return value;
  }
  return null;
}

export function parseOptionalFloat(value: unknown): number | null {
  if (value == null || value === "") return null;
  const n = Number(String(value).trim());
  if (!Number.isFinite(n)) return null;
  return n;
}

export function formatSupplyFieldValue(
  field: SupplyEditableField,
  value: string | number | SupplyStatus | null | undefined,
  partyNameById?: Map<string, string>,
): string {
  if (value == null || value === "") return "（空）";
  if (field === "status") {
    return SUPPLY_STATUS_LABELS[value as SupplyStatus] ?? String(value);
  }
  if (field === "partyId" && partyNameById) {
    return partyNameById.get(String(value)) ?? String(value);
  }
  return String(value);
}

export type SupplyFieldChange = {
  field: SupplyEditableField;
  from: string | null;
  to: string | null;
  label: string;
  title: string;
  isTemplateNote: boolean;
  isStatus: boolean;
};

/** Diff editable supply fields for update-log entries. */
export function buildSupplyFieldChanges(
  before: Pick<SupplyOffer, SupplyEditableField>,
  after: SupplyEditableValues,
  partyNameById?: Map<string, string>,
): SupplyFieldChange[] {
  const changes: SupplyFieldChange[] = [];
  for (const field of SUPPLY_EDITABLE_FIELDS) {
    const fromRaw = before[field] ?? null;
    const toRaw = after[field] ?? null;
    const from = fromRaw == null ? null : String(fromRaw);
    const to = toRaw == null ? null : String(toRaw);
    if (from === to) continue;
    const label = SUPPLY_FIELD_LABELS[field];
    const isTemplateNote = field === "templateNote";
    const isStatus = field === "status";
    changes.push({
      field,
      from,
      to,
      label,
      title: formatFieldDiffTitle(
        label,
        formatSupplyFieldValue(field, fromRaw as never, partyNameById),
        formatSupplyFieldValue(field, toRaw as never, partyNameById),
      ),
      isTemplateNote,
      isStatus,
    });
  }
  return changes;
}

export function supplyValuesFromForm(input: {
  partyId: string;
  status: SupplyStatus;
  title?: string | null;
  goodsForm?: string | null;
  brand?: string | null;
  model?: string | null;
  quantityAvailable?: string | number | null;
  originRegion?: string | null;
  originCity?: string | null;
  deliveryRegion?: string | null;
  deliveryCity?: string | null;
  goodsCondition?: string | null;
  templateNote?: string | null;
}): SupplyEditableValues {
  return {
    partyId: String(input.partyId || "").trim(),
    status: input.status,
    title: normalizeOptionalText(input.title),
    goodsForm: normalizeOptionalText(input.goodsForm),
    brand: normalizeOptionalText(input.brand),
    model: normalizeOptionalText(input.model),
    quantityAvailable: parseOptionalFloat(input.quantityAvailable),
    originRegion: normalizeOptionalText(input.originRegion),
    originCity: normalizeOptionalText(input.originCity),
    deliveryRegion: normalizeOptionalText(input.deliveryRegion),
    deliveryCity: normalizeOptionalText(input.deliveryCity),
    goodsCondition: normalizeOptionalText(input.goodsCondition),
    templateNote: normalizeOptionalText(input.templateNote),
  };
}

export function packageValuesFromForm(formData: FormData): SupplyPackageFormValues {
  return {
    moq: parseOptionalFloat(formData.get("packageMoq")),
    unitPriceAmount: parseOptionalFloat(formData.get("packageUnitPrice")),
    currency: normalizeOptionalText(formData.get("packageCurrency")) ?? "CNY",
    label: normalizeOptionalText(formData.get("packageLabel")),
  };
}

/** True when the optional package row has any useful data to persist. */
export function packageHasData(pkg: SupplyPackageFormValues): boolean {
  return (
    pkg.moq != null ||
    pkg.unitPriceAmount != null ||
    Boolean(pkg.label) ||
    (Boolean(pkg.currency) && pkg.currency !== "CNY")
  );
}

export const SUPPLY_PACKAGE_FIELD_LABELS = {
  label: "套餐标签",
  moq: "套餐MOQ",
  unitPriceAmount: "套餐单价",
  currency: "套餐币种",
} as const;

export type SupplyPackageFieldChange = {
  field: "package.label" | "package.moq" | "package.unitPriceAmount" | "package.currency";
  from: string | null;
  to: string | null;
  title: string;
};

const PACKAGE_DIFF_FIELDS = [
  "label",
  "moq",
  "unitPriceAmount",
  "currency",
] as const;

/** Diff the optional price-package row for update-log entries. `after: null` = cleared. */
export function buildSupplyPackageChanges(
  before: SupplyPackageFormValues | null,
  after: SupplyPackageFormValues | null,
): SupplyPackageFieldChange[] {
  const changes: SupplyPackageFieldChange[] = [];
  for (const field of PACKAGE_DIFF_FIELDS) {
    const fromRaw = before?.[field] ?? null;
    const toRaw = after?.[field] ?? null;
    const from = fromRaw == null ? null : String(fromRaw);
    const to = toRaw == null ? null : String(toRaw);
    if (from === to) continue;
    const label = SUPPLY_PACKAGE_FIELD_LABELS[field];
    changes.push({
      field: `package.${field}`,
      from,
      to,
      title: formatFieldDiffTitle(
        label,
        displayLogValue(from),
        displayLogValue(to),
      ),
    });
  }
  return changes;
}
