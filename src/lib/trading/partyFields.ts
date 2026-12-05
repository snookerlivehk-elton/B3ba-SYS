import type { Party, PartyRole } from "@prisma/client";
import { PARTY_ROLE_LABELS } from "./statusLabels";
import { formatFieldDiffTitle } from "./logDiffFormat";

export const PARTY_EDITABLE_FIELDS = [
  "role",
  "name",
  "contactName",
  "contactPhone",
  "contactEmail",
  "address",
] as const;

export type PartyEditableField = (typeof PARTY_EDITABLE_FIELDS)[number];

export type PartyEditableValues = {
  role: PartyRole;
  name: string;
  contactName: string | null;
  contactPhone: string | null;
  contactEmail: string | null;
  address: string | null;
};

export const PARTY_FIELD_LABELS: Record<PartyEditableField, string> = {
  role: "角色",
  name: "名称",
  contactName: "联络人",
  contactPhone: "电话",
  contactEmail: "电邮",
  address: "地址",
};

export function normalizeOptionalText(value: unknown): string | null {
  if (value == null) return null;
  const trimmed = String(value).trim();
  return trimmed.length === 0 ? null : trimmed;
}

export function formatPartyFieldValue(
  field: PartyEditableField,
  value: string | PartyRole | null | undefined,
): string {
  if (value == null || value === "") return "（空）";
  if (field === "role") {
    return PARTY_ROLE_LABELS[value as PartyRole] ?? String(value);
  }
  return String(value);
}

export type PartyFieldChange = {
  field: PartyEditableField;
  from: string | null;
  to: string | null;
  label: string;
  title: string;
};

/** Diff editable party card fields for update-log entries. */
export function buildPartyFieldChanges(
  before: Pick<Party, PartyEditableField>,
  after: PartyEditableValues,
): PartyFieldChange[] {
  const changes: PartyFieldChange[] = [];
  for (const field of PARTY_EDITABLE_FIELDS) {
    const fromRaw = before[field] ?? null;
    const toRaw = after[field] ?? null;
    const from = fromRaw == null ? null : String(fromRaw);
    const to = toRaw == null ? null : String(toRaw);
    if (from === to) continue;
    const label = PARTY_FIELD_LABELS[field];
    changes.push({
      field,
      from,
      to,
      label,
      title: formatFieldDiffTitle(
        label,
        formatPartyFieldValue(field, fromRaw),
        formatPartyFieldValue(field, toRaw),
      ),
    });
  }
  return changes;
}

export function parsePartyRole(value: unknown): PartyRole | null {
  if (value === "SUPPLIER" || value === "INTERMEDIARY") return value;
  return null;
}

export function partyValuesFromForm(input: {
  role: PartyRole;
  name: string;
  contactName?: string | null;
  contactPhone?: string | null;
  contactEmail?: string | null;
  address?: string | null;
}): PartyEditableValues {
  return {
    role: input.role,
    name: input.name.trim(),
    contactName: normalizeOptionalText(input.contactName),
    contactPhone: normalizeOptionalText(input.contactPhone),
    contactEmail: normalizeOptionalText(input.contactEmail),
    address: normalizeOptionalText(input.address),
  };
}
