import type { CustomerLead, CustomerStatus } from "@prisma/client";
import { CUSTOMER_STATUS_LABELS } from "./statusLabels";
import { normalizeOptionalText } from "./partyFields";
import { parseOptionalFloat } from "./supplyFields";
import { formatFieldDiffTitle } from "./logDiffFormat";

export const CUSTOMER_EDITABLE_FIELDS = [
  "partyId",
  "status",
  "title",
  "companyName",
  "contactName",
  "contactPhone",
  "contactEmail",
  "quantityMin",
  "quantityMax",
  "targetPrice",
  "currency",
  "templateNote",
] as const;

export type CustomerEditableField = (typeof CUSTOMER_EDITABLE_FIELDS)[number];

export type CustomerEditableValues = {
  partyId: string;
  status: CustomerStatus;
  title: string;
  companyName: string | null;
  contactName: string | null;
  contactPhone: string | null;
  contactEmail: string | null;
  quantityMin: number | null;
  quantityMax: number | null;
  targetPrice: number | null;
  currency: string;
  templateNote: string | null;
};

export const CUSTOMER_FIELD_LABELS: Record<CustomerEditableField, string> = {
  partyId: "Party",
  status: "状态",
  title: "标题",
  companyName: "公司名",
  contactName: "联络人",
  contactPhone: "电话",
  contactEmail: "电邮",
  quantityMin: "数量下限",
  quantityMax: "数量上限",
  targetPrice: "目标价",
  currency: "币种",
  templateNote: "模版备注",
};

export function parseCustomerStatus(value: unknown): CustomerStatus | null {
  if (value === "REAL" || value === "GENERAL" || value === "ARCHIVED") {
    return value;
  }
  return null;
}

export function formatCustomerFieldValue(
  field: CustomerEditableField,
  value: string | number | CustomerStatus | null | undefined,
  partyNameById?: Map<string, string>,
): string {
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
    const from = fromRaw == null ? null : String(fromRaw);
    const to = toRaw == null ? null : String(toRaw);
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
        formatCustomerFieldValue(field, fromRaw as never, partyNameById),
        formatCustomerFieldValue(field, toRaw as never, partyNameById),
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
  title?: string | null;
  companyName?: string | null;
  contactName?: string | null;
  contactPhone?: string | null;
  contactEmail?: string | null;
  quantityMin?: string | number | null;
  quantityMax?: string | number | null;
  targetPrice?: string | number | null;
  currency?: string | null;
  templateNote?: string | null;
}): CustomerEditableValues {
  return {
    partyId: String(input.partyId || "").trim(),
    status: input.status,
    title: normalizeOptionalText(input.title) ?? "",
    companyName: normalizeOptionalText(input.companyName),
    contactName: normalizeOptionalText(input.contactName),
    contactPhone: normalizeOptionalText(input.contactPhone),
    contactEmail: normalizeOptionalText(input.contactEmail),
    quantityMin: parseOptionalFloat(input.quantityMin),
    quantityMax: parseOptionalFloat(input.quantityMax),
    targetPrice: parseOptionalFloat(input.targetPrice),
    currency: normalizeOptionalText(input.currency) ?? "CNY",
    templateNote: normalizeOptionalText(input.templateNote),
  };
}
