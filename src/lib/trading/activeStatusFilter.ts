import type { CustomerStatus, Prisma, SupplyStatus } from "@prisma/client";

/**
 * Default list + match visibility (Snooker 2026-12-05):
 * - Supply: hide 已售 (SOLD) + 封存 (CLOSED)
 * - Customer: hide 封存 (ARCHIVED)
 * Optional query toggle「含封存／已售」includes them.
 */

export const ACTIVE_SUPPLY_STATUSES = [
  "CURRENT",
  "HOT",
] as const satisfies readonly SupplyStatus[];

export const ACTIVE_CUSTOMER_STATUSES = [
  "REAL",
  "GENERAL",
] as const satisfies readonly CustomerStatus[];

export const INCLUDE_ARCHIVED_SOLD_PARAM = "includeArchivedSold";

export const INCLUDE_ARCHIVED_SOLD_LABEL = "含封存／已售";

/** Truthy query values for the include toggle. */
export function parseIncludeArchivedSold(
  raw: string | string[] | null | undefined,
): boolean {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value) return false;
  const v = value.trim().toLowerCase();
  return v === "1" || v === "true" || v === "yes" || v === "on";
}

export function isActiveSupplyStatus(status: SupplyStatus | string): boolean {
  return (ACTIVE_SUPPLY_STATUSES as readonly string[]).includes(status);
}

export function isActiveCustomerStatus(
  status: CustomerStatus | string,
): boolean {
  return (ACTIVE_CUSTOMER_STATUSES as readonly string[]).includes(status);
}

/** Prisma `where` for supply list / match candidates. */
export function supplyListStatusWhere(
  includeArchivedSold: boolean,
): Prisma.SupplyOfferWhereInput {
  if (includeArchivedSold) return {};
  return { status: { in: [...ACTIVE_SUPPLY_STATUSES] } };
}

/** Prisma `where` for customer list / match candidates. */
export function customerListStatusWhere(
  includeArchivedSold: boolean,
): Prisma.CustomerLeadWhereInput {
  if (includeArchivedSold) return {};
  return { status: { in: [...ACTIVE_CUSTOMER_STATUSES] } };
}

/** Build href that toggles「含封存／已售」on a list path. */
export function includeArchivedSoldHref(
  pathname: string,
  includeArchivedSold: boolean,
): string {
  if (!includeArchivedSold) return pathname;
  return `${pathname}?${INCLUDE_ARCHIVED_SOLD_PARAM}=1`;
}
