import type { PackageTag, SupplyOffer, SupplyStatus } from "@prisma/client";
import { SUPPLY_STATUS_LABELS } from "./statusLabels";
import { normalizeOptionalText } from "./partyFields";
import { displayLogValue, formatFieldDiffTitle } from "./logDiffFormat";
import { packageTagLabel, parsePackageTag } from "./packageTag";
import { parseMultiSelectForm } from "./fieldLexicon";
import { mapLegacyPaymentMethods } from "./settingsTradeTerms";
import { normalizeTradeLocations } from "./tradeLocations";

export const SUPPLY_EDITABLE_FIELDS = [
  "partyId",
  "status",
  "packageTag",
  "title",
  "tradeLocations",
  "brand",
  "model",
  "nicLabel",
  "quantityAvailable",
  "moq",
  "paymentMethods",
  "currency",
  "cost",
  "quote",
  "offlineCollect",
  "templateNote",
] as const;

export type SupplyEditableField = (typeof SUPPLY_EDITABLE_FIELDS)[number];

export type SupplyEditableValues = {
  partyId: string;
  status: SupplyStatus;
  packageTag: PackageTag | null;
  title: string | null;
  tradeLocations: string[];
  brand: string | null;
  model: string | null;
  nicLabel: string | null;
  quantityAvailable: number | null;
  moq: number | null;
  paymentMethods: string[];
  currency: string;
  cost: number | null;
  quote: number | null;
  offlineCollect: boolean;
  templateNote: string | null;
};

export const SUPPLY_FIELD_LABELS: Record<SupplyEditableField, string> = {
  partyId: "Party",
  status: "状态",
  packageTag: "套餐标签",
  title: "标题",
  tradeLocations: "交易地点",
  brand: "品牌",
  model: "型号",
  nicLabel: "NIC",
  quantityAvailable: "可售数量",
  moq: "MOQ",
  paymentMethods: "付款方式",
  currency: "币种",
  cost: "成本",
  quote: "原单价",
  offlineCollect: "线下收款",
  templateNote: "模版备注",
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

export function parseOfflineCollect(value: unknown): boolean {
  const s = String(value ?? "")
    .trim()
    .toLowerCase();
  return s === "Y" || s === "yes" || s === "true" || s === "1" || s === "on";
}

function formatList(values: string[] | null | undefined): string {
  const list = (values ?? []).map((v) => v.trim()).filter(Boolean);
  return list.length ? list.join("、") : "（空）";
}

export function formatSupplyFieldValue(
  field: SupplyEditableField,
  value: unknown,
  partyNameById?: Map<string, string>,
): string {
  if (field === "tradeLocations" || field === "paymentMethods") {
    return formatList(value as string[] | null | undefined);
  }
  if (field === "offlineCollect") {
    if (value == null) return "（空）";
    return value ? "是" : "否";
  }
  if (field === "packageTag") {
    return packageTagLabel(value as PackageTag | null) || "（空）";
  }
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

function serializeComparable(
  field: SupplyEditableField,
  value: unknown,
): string | null {
  if (field === "tradeLocations" || field === "paymentMethods") {
    const list = ((value as string[] | null | undefined) ?? [])
      .map((v) => v.trim())
      .filter(Boolean)
      .sort();
    return list.length ? list.join("\u0001") : null;
  }
  if (field === "offlineCollect") {
    if (value == null) return null;
    return value ? "1" : "0";
  }
  if (value == null || value === "") return null;
  return String(value);
}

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
    const from = serializeComparable(field, fromRaw);
    const to = serializeComparable(field, toRaw);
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
        formatSupplyFieldValue(field, fromRaw, partyNameById),
        formatSupplyFieldValue(field, toRaw, partyNameById),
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
  packageTag?: string | null;
  title?: string | null;
  tradeLocations?: string[] | null;
  brand?: string | null;
  model?: string | null;
  nicLabel?: string | null;
  quantityAvailable?: string | number | null;
  moq?: string | number | null;
  paymentMethods?: string[] | null;
  currency?: string | null;
  cost?: string | number | null;
  quote?: string | number | null;
  offlineCollect?: unknown;
  templateNote?: string | null;
}): SupplyEditableValues {
  return {
    partyId: String(input.partyId || "").trim(),
    status: input.status,
    packageTag: parsePackageTag(input.packageTag),
    title: normalizeOptionalText(input.title),
    tradeLocations: normalizeTradeLocations(input.tradeLocations ?? []),
    brand: normalizeOptionalText(input.brand),
    model: normalizeOptionalText(input.model),
    nicLabel: normalizeOptionalText(input.nicLabel),
    quantityAvailable: parseOptionalFloat(input.quantityAvailable),
    moq: parseOptionalFloat(input.moq),
    paymentMethods: mapLegacyPaymentMethods(
      (input.paymentMethods ?? []).map((v) => v.trim()).filter(Boolean),
    ),
    currency: normalizeOptionalText(input.currency) ?? "CNY",
    cost: parseOptionalFloat(input.cost),
    quote: parseOptionalFloat(input.quote),
    offlineCollect: parseOfflineCollect(input.offlineCollect),
    templateNote: normalizeOptionalText(input.templateNote),
  };
}

export function supplyValuesFromFormData(
  formData: FormData,
  status: SupplyStatus,
): SupplyEditableValues {
  return supplyValuesFromForm({
    partyId: String(formData.get("partyId") || ""),
    status,
    packageTag: String(formData.get("packageTag") || ""),
    title: String(formData.get("title") || ""),
    tradeLocations: parseMultiSelectForm(formData, "tradeLocations"),
    brand: String(formData.get("brand") || ""),
    model: String(formData.get("model") || ""),
    nicLabel: String(formData.get("nicLabel") || ""),
    quantityAvailable: String(formData.get("quantityAvailable") || ""),
    moq: String(formData.get("moq") || ""),
    paymentMethods: parseMultiSelectForm(formData, "paymentMethods"),
    currency: String(formData.get("currency") || ""),
    cost: String(formData.get("cost") || ""),
    quote: String(formData.get("quote") || ""),
    offlineCollect: formData.get("offlineCollect"),
    templateNote: String(formData.get("templateNote") || ""),
  });
}

/** Sync primary package row from offer-level pricing fields. */
export function primaryPackageFromOffer(values: SupplyEditableValues): {
  label: string;
  moq: number | null;
  unitPriceAmount: number | null;
  currency: string;
  paymentMethod: string | null;
} {
  return {
    label: packageTagLabel(values.packageTag) || "套餐",
    moq: values.moq,
    unitPriceAmount: values.quote,
    currency: values.currency || "CNY",
    paymentMethod: values.paymentMethods[0] ?? null,
  };
}

export function packageHasOfferPricing(values: SupplyEditableValues): boolean {
  return (
    values.moq != null ||
    values.quote != null ||
    values.paymentMethods.length > 0 ||
    Boolean(values.packageTag)
  );
}

/** @deprecated package row helpers kept for update-log tests of legacy diffs */
export type SupplyPackageFormValues = {
  moq: number | null;
  unitPriceAmount: number | null;
  currency: string;
  label: string | null;
};

export function packageValuesFromForm(formData: FormData): SupplyPackageFormValues {
  return {
    moq: parseOptionalFloat(formData.get("moq") ?? formData.get("packageMoq")),
    unitPriceAmount: parseOptionalFloat(
      formData.get("quote") ?? formData.get("packageUnitPrice"),
    ),
    currency:
      normalizeOptionalText(
        formData.get("currency") ?? formData.get("packageCurrency"),
      ) ?? "CNY",
    label:
      normalizeOptionalText(formData.get("packageLabel")) ??
      (packageTagLabel(parsePackageTag(formData.get("packageTag"))) || null),
  };
}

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
