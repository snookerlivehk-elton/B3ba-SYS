import type { PackageTag, SupplyOffer, SupplyStatus } from "@prisma/client";
import { SUPPLY_STATUS_LABELS } from "./statusLabels";
import { normalizeOptionalText } from "./partyFields";
import { displayLogValue, formatFieldDiffTitle } from "./logDiffFormat";
import { packageTagLabel, parsePackageTag } from "./packageTag";
import { parseMultiSelectForm } from "./fieldLexicon";
import { mapLegacyPaymentMethods } from "./settingsTradeTerms";
import { normalizeTradeLocations } from "./tradeLocations";
import {
  formatCurrencies,
  normalizeCurrencies,
  primaryCurrency,
} from "./currencies";
import {
  isUnspecifiedOrWildcard,
  normalizeBrandModelMemory,
} from "./unspecifiedField";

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
  "currencies",
  "costMin",
  "costMax",
  "quoteMin",
  "quoteMax",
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
  currencies: string[];
  costMin: number | null;
  costMax: number | null;
  quoteMin: number | null;
  quoteMax: number | null;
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
  nicLabel: "内存",
  quantityAvailable: "可售数量",
  moq: "MOQ",
  paymentMethods: "付款方式",
  currencies: "币种",
  costMin: "成本最低价（万）",
  costMax: "成本最高价（万）",
  quoteMin: "原单价最低价（万）",
  quoteMax: "原单价最高价（万）",
  offlineCollect: "可代收",
  templateNote: "模版备注",
};

/**
 * Format a min–max price pair in 万 for display / titles.
 * Single value (min===max, or only one side filled) renders without a range.
 */
export function formatPriceRangeWan(
  min: number | null | undefined,
  max: number | null | undefined,
  currency?: string | null,
): string | null {
  if (min == null && max == null) return null;
  let range: string;
  if (min != null && max != null) {
    range = min === max ? `${min} 万` : `${min} – ${max} 万`;
  } else {
    // Only one side filled → treat as a single value (no open range wording)
    range = `${min ?? max} 万`;
  }
  const cur = currency?.trim();
  return cur ? `${range} ${cur}` : range;
}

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
  return s === "y" || s === "yes" || s === "true" || s === "1" || s === "on";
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
  if (
    field === "tradeLocations" ||
    field === "paymentMethods" ||
    field === "currencies"
  ) {
    if (field === "currencies") {
      return formatCurrencies(value as string[] | null | undefined);
    }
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
  if (
    field === "tradeLocations" ||
    field === "paymentMethods" ||
    field === "currencies"
  ) {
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
  if (field === "brand" || field === "model" || field === "nicLabel") {
    if (isUnspecifiedOrWildcard(value as string | null | undefined)) {
      return null;
    }
    return String(value).trim();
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
  currencies?: string[] | null;
  /** @deprecated prefer currencies */
  currency?: string | null;
  costMin?: string | number | null;
  costMax?: string | number | null;
  quoteMin?: string | number | null;
  quoteMax?: string | number | null;
  offlineCollect?: unknown;
  templateNote?: string | null;
}): SupplyEditableValues {
  const currencies = normalizeCurrencies(
    input.currencies?.length
      ? input.currencies
      : input.currency
        ? [String(input.currency)]
        : [],
  );
  return {
    partyId: String(input.partyId || "").trim(),
    status: input.status,
    packageTag: parsePackageTag(input.packageTag),
    title: normalizeOptionalText(input.title),
    tradeLocations: normalizeTradeLocations(input.tradeLocations ?? []),
    brand: normalizeBrandModelMemory(input.brand),
    model: normalizeBrandModelMemory(input.model),
    nicLabel: normalizeBrandModelMemory(input.nicLabel),
    quantityAvailable: parseOptionalFloat(input.quantityAvailable),
    moq: parseOptionalFloat(input.moq),
    paymentMethods: mapLegacyPaymentMethods(
      (input.paymentMethods ?? []).map((v) => v.trim()).filter(Boolean),
    ),
    currencies,
    costMin: parseOptionalFloat(input.costMin),
    costMax: parseOptionalFloat(input.costMax),
    quoteMin: parseOptionalFloat(input.quoteMin),
    quoteMax: parseOptionalFloat(input.quoteMax),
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
    currencies: parseMultiSelectForm(formData, "currencies"),
    costMin: String(formData.get("costMin") || formData.get("cost") || ""),
    costMax: String(formData.get("costMax") || ""),
    quoteMin: String(formData.get("quoteMin") || formData.get("quote") || ""),
    quoteMax: String(formData.get("quoteMax") || ""),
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
    unitPriceAmount: values.quoteMin ?? values.quoteMax,
    currency: primaryCurrency(values.currencies),
    paymentMethod: values.paymentMethods[0] ?? null,
  };
}

export function packageHasOfferPricing(values: SupplyEditableValues): boolean {
  return (
    values.moq != null ||
    values.quoteMin != null ||
    values.quoteMax != null ||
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
      formData.get("quoteMin") ??
        formData.get("quote") ??
        formData.get("packageUnitPrice"),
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
