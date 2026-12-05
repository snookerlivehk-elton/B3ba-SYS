import type { Prisma } from "@prisma/client";

/**
 * Party list visibility (Snooker):
 * - Default: hide disabled contacts
 * - Optional query toggle「含停用」includes them
 * - Soft flag only — never hard-delete
 */

export const INCLUDE_DISABLED_PARAM = "includeDisabled";

export const INCLUDE_DISABLED_LABEL = "含停用";

/** Shared checkbox / query truthy parser. */
export function parseIncludeDisabled(
  raw: string | string[] | null | undefined,
): boolean {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value) return false;
  const v = value.trim().toLowerCase();
  return v === "1" || v === "true" || v === "yes" || v === "on";
}

/** Prisma `where` for the party list page. */
export function partyListWhere(
  includeDisabled: boolean,
): Prisma.PartyWhereInput {
  if (includeDisabled) return {};
  return { isDisabled: false };
}

/**
 * Prisma `where` for supply／customer party keyword pickers.
 * Always excludes disabled parties; optionally keeps the currently
 * assigned party so an existing disabled selection remains editable.
 */
export function partyPickerWhere(opts?: {
  includePartyId?: string | null;
}): Prisma.PartyWhereInput {
  const includePartyId = opts?.includePartyId?.trim() || null;
  if (includePartyId) {
    return {
      OR: [{ isDisabled: false }, { id: includePartyId }],
    };
  }
  return { isDisabled: false };
}

/** Href that toggles「含停用」on the parties list. */
export function includeDisabledHref(
  pathname: string,
  includeDisabled: boolean,
): string {
  if (!includeDisabled) return pathname;
  return `${pathname}?${INCLUDE_DISABLED_PARAM}=1`;
}

/**
 * Block assigning a disabled party on create, or when changing party on edit.
 * Keeping an already-assigned disabled party is allowed.
 */
export function partyAssignBlockedMessage(
  party: { isDisabled: boolean },
  opts?: { currentPartyId?: string | null; selectedPartyId: string },
): string | null {
  if (!party.isDisabled) return null;
  if (
    opts?.currentPartyId &&
    opts.currentPartyId === opts.selectedPartyId
  ) {
    return null;
  }
  return "该联络人已停用，无法选用";
}

/** Select shape shared by supply／customer party pickers. */
export const PARTY_PICKER_SELECT = {
  id: true,
  recordCode: true,
  name: true,
  contactName: true,
  contactPhone: true,
  contactEmail: true,
} as const;
