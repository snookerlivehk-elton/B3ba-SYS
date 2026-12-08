import type { CustomerLead, CustomerStatus, PackageTag } from "@prisma/client";
import { CUSTOMER_STATUS_LABELS } from "./statusLabels";
import { normalizeOptionalText } from "./partyFields";
import {
  parseOfflineCollect,
  parseOptionalFloat,
} from "./supplyFields";
import { formatFieldDiffTitle } from "./logDiffFormat";
import { packageTagLabel, parsePackageTag } from "./packageTag";
import { parseMultiSelectForm } from "./fieldLexicon";
import { mapLegacyPaymentMethods } from "./settingsTradeTerms";
import { normalizeTradeLocations } from "./tradeLocations";
import {
  formatCurrencies,
  normalizeCurrencies,
} from "./currencies";
import {
  isUnspecifiedOrWildcard,
  normalizeBrandModelMemory,
} from "./unspecifiedField";

export const CUSTOMER_EDITABLE_FIELDS = [
  "partyId",
  "status",
  "packageTag",
  "title",
  "tradeLocations",
  "brand",
  "model",
  "nicLabel",
  "paymentMethods",
  "currencies",
  "targetPrice",
  "needsOfflineCollect",
  "templateNote",
] as const;

export type CustomerEditableField = (typeof CUSTOMER_EDITABLE_FIELDS)[number];

export type CustomerEditableValues = {
  partyId: string;
  status: CustomerStatus;
  packageTag: PackageTag | null;
  title: string;
  tradeLocations: string[];
  brand: string | null;
  model: string | null;
  nicLabel: string | null;
  paymentMethods: string[];
  currencies: string[];
  targetPrice: number | null;
  needsOfflineCollect: boolean;
  templateNote: string | null;
};

export const CUSTOMER_FIELD_LABELS: Record<CustomerEditableField, string> = {
  partyId: "Party",
  status: "状态",
  packageTag: "套餐标签",
  title: "标题",
  tradeLocations: "交易地点",
  brand: "品牌",
  model: "型号",
  nicLabel: "内存",
  paymentMethods: "付款方式",
  currencies: "币种",
  targetPrice: "金额（目标价／万）",
  needsOfflineCollect: "需要代收",
  templateNote: "模版备注",
};

export function parseCustomerStatus(value: unknown): CustomerStatus | null {
  if (value === "REAL" || value === "GENERAL" || value === "ARCHIVED") {
    return value;
  }
  return null;
}

function formatList(values: string[] | null | undefined): string {
  const list = (values ?? []).map((v) => v.trim()).filter(Boolean);
  return list.length ? list.join("、") : "（空）";
}

export function formatCustomerFieldValue(
  field: CustomerEditableField,
  value: unknown,
  partyNameById?: Map<string, string>,
): string {
  if (field === "tradeLocations" || field === "paymentMethods") {
    return formatList(value as string[] | null | undefined);
  }
  if (field === "currencies") {
    return formatCurrencies(value as string[] | null | undefined);
  }
  if (field === "needsOfflineCollect") {
    if (value == null) return "（空）";
    return value ? "是" : "否";
  }
  if (field === "packageTag") {
    return packageTagLabel(value as PackageTag | null) || "（空）";
  }
  if (value == null || value === "") return "（空）";
  if (field === "status") {
    return CUSTOMER_STATUS_LABELS[value as CustomerStatus] ?? String(value);
  }
  if (field === "partyId" && partyNameById) {
    return partyNameById.get(String(value)) ?? String(value);
  }
  return String(value);
}

export type CustomerFieldChange = {
  field: CustomerEditableField;
  from: string | null;
  to: string | null;
  label: string;
  title: string;
  isTemplateNote: boolean;
  isStatus: boolean;
};

function serializeComparable(
  field: CustomerEditableField,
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
  if (field === "needsOfflineCollect") {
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

/** Diff editable customer fields for update-log entries. */
export function buildCustomerFieldChanges(
  before: Pick<CustomerLead, CustomerEditableField>,
  after: CustomerEditableValues,
  partyNameById?: Map<string, string>,
): CustomerFieldChange[] {
  const changes: CustomerFieldChange[] = [];
  for (const field of CUSTOMER_EDITABLE_FIELDS) {
    const fromRaw = before[field] ?? null;
    const toRaw = after[field] ?? null;
    const from = serializeComparable(field, fromRaw);
    const to = serializeComparable(field, toRaw);
    if (from === to) continue;
    const label = CUSTOMER_FIELD_LABELS[field];
    const isTemplateNote = field === "templateNote";
    const isStatus = field === "status";
    changes.push({
      field,
      from,
      to,
      label,
      title: formatFieldDiffTitle(
        label,
        formatCustomerFieldValue(field, fromRaw, partyNameById),
        formatCustomerFieldValue(field, toRaw, partyNameById),
      ),
      isTemplateNote,
      isStatus,
    });
  }
  return changes;
}

export function customerValuesFromForm(input: {
  partyId: string;
  status: CustomerStatus;
  packageTag?: string | null;
  title?: string | null;
  tradeLocations?: string[] | null;
  brand?: string | null;
  model?: string | null;
  nicLabel?: string | null;
  paymentMethods?: string[] | null;
  currencies?: string[] | null;
  /** @deprecated prefer currencies */
  currency?: string | null;
  targetPrice?: string | number | null;
  needsOfflineCollect?: unknown;
  templateNote?: string | null;
}): CustomerEditableValues {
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
    title: normalizeOptionalText(input.title) ?? "",
    tradeLocations: normalizeTradeLocations(input.tradeLocations ?? []),
    brand: normalizeBrandModelMemory(input.brand),
    model: normalizeBrandModelMemory(input.model),
    nicLabel: normalizeBrandModelMemory(input.nicLabel),
    paymentMethods: mapLegacyPaymentMethods(
      (input.paymentMethods ?? []).map((v) => v.trim()).filter(Boolean),
    ),
    currencies,
    targetPrice: parseOptionalFloat(input.targetPrice),
    needsOfflineCollect: parseOfflineCollect(input.needsOfflineCollect),
    templateNote: normalizeOptionalText(input.templateNote),
  };
}

export function customerValuesFromFormData(
  formData: FormData,
  status: CustomerStatus,
): CustomerEditableValues {
  return customerValuesFromForm({
    partyId: String(formData.get("partyId") || ""),
    status,
    packageTag: String(formData.get("packageTag") || ""),
    title: String(formData.get("title") || ""),
    tradeLocations: parseMultiSelectForm(formData, "tradeLocations"),
    brand: String(formData.get("brand") || ""),
    model: String(formData.get("model") || ""),
    nicLabel: String(formData.get("nicLabel") || ""),
    paymentMethods: parseMultiSelectForm(formData, "paymentMethods"),
    currencies: parseMultiSelectForm(formData, "currencies"),
    targetPrice: String(formData.get("targetPrice") || ""),
    needsOfflineCollect: formData.get("needsOfflineCollect"),
    templateNote: String(formData.get("templateNote") || ""),
  });
}

/** Re-export for callers that still import float parsing from customer module paths. */
export { parseOptionalFloat };
