import type { Party } from "@prisma/client";
import { formatFieldDiffTitle } from "./logDiffFormat";
import { parseCheckbox } from "./settingsUsers";

export const PARTY_EDITABLE_FIELDS = [
  "name",
  "contactName",
  "contactPhone",
  "contactEmail",
  "address",
  "remarks",
  "isDisabled",
] as const;

export type PartyEditableField = (typeof PARTY_EDITABLE_FIELDS)[number];

export type PartyEditableValues = {
  name: string;
  contactName: string | null;
  contactPhone: string | null;
  contactEmail: string | null;
  address: string | null;
  remarks: string | null;
  isDisabled: boolean;
};

export const PARTY_FIELD_LABELS: Record<PartyEditableField, string> = {
  name: "名称",
  contactName: "联络人",
  contactPhone: "电话",
  contactEmail: "电邮",
  address: "地址",
  remarks: "备注",
  isDisabled: "停用",
};

export function normalizeOptionalText(value: unknown): string | null {
  if (value == null) return null;
  const trimmed = String(value).trim();
  return trimmed.length === 0 ? null : trimmed;
}

export function formatPartyFieldValue(
  field: PartyEditableField,
  value: string | boolean | null | undefined,
): string {
  if (field === "isDisabled") {
    return value ? "是" : "否";
  }
  if (value == null || value === "") return "（空）";
  return String(value);
}

export type PartyFieldChange = {
  field: PartyEditableField;
  from: string | null;
  to: string | null;
  label: string;
  title: string;
};

function serializeComparable(
  field: PartyEditableField,
  value: unknown,
): string | null {
  if (field === "isDisabled") {
    return value ? "1" : "0";
  }
  if (value == null || value === "") return null;
  return String(value);
}

/** Diff editable party card fields for update-log entries. */
export function buildPartyFieldChanges(
  before: Pick<Party, PartyEditableField>,
  after: PartyEditableValues,
): PartyFieldChange[] {
  const changes: PartyFieldChange[] = [];
  for (const field of PARTY_EDITABLE_FIELDS) {
    const fromRaw = before[field] ?? (field === "isDisabled" ? false : null);
    const toRaw = after[field] ?? (field === "isDisabled" ? false : null);
    const from = serializeComparable(field, fromRaw);
    const to = serializeComparable(field, toRaw);
    if (from === to) continue;
    const label = PARTY_FIELD_LABELS[field];
    changes.push({
      field,
      from,
      to,
      label,
      title: formatFieldDiffTitle(
        label,
        formatPartyFieldValue(field, fromRaw as string | boolean | null),
        formatPartyFieldValue(field, toRaw as string | boolean | null),
      ),
    });
  }
  return changes;
}

export function partyValuesFromForm(input: {
  name: string;
  contactName?: string | null;
  contactPhone?: string | null;
  contactEmail?: string | null;
  address?: string | null;
  remarks?: string | null;
  isDisabled?: unknown;
}): PartyEditableValues {
  return {
    name: input.name.trim(),
    contactName: normalizeOptionalText(input.contactName),
    contactPhone: normalizeOptionalText(input.contactPhone),
    contactEmail: normalizeOptionalText(input.contactEmail),
    address: normalizeOptionalText(input.address),
    remarks: normalizeOptionalText(input.remarks),
    // Unchecked HTML checkbox omits the field → false
    isDisabled: parseCheckbox(input.isDisabled, false),
  };
}
