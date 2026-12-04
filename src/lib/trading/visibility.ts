/**
 * Field-level visibility (R5 / §5.7).
 * Owner / SYS_ADMIN → full object.
 * Other USER → non-PII whitelist only; company/supplier names fully masked.
 */

import type { TradingContext } from "@/lib/auth/types";
import { canViewFullRecord } from "./permissions";

export const COMPANY_NAME_MASK = "****";

const LEAD_PUBLIC_KEYS = [
  "id",
  "title",
  "status",
  "currency",
  "tradeTermCodes",
  "specValues",
  "quantityMin",
  "quantityMax",
  "targetPrice",
  "updatedAt",
  "lastTimelineAt",
  "createdAt",
] as const;

const OFFER_PUBLIC_KEYS = [
  "id",
  "title",
  "status",
  "listingCode",
  "goodsForm",
  "brand",
  "model",
  "chassisModel",
  "memoryLabel",
  "nicLabel",
  "gpuCount",
  "gpuModule",
  "cpuSpec",
  "storageSpec",
  "goodsCondition",
  "quantityAvailable",
  "qtyTotal",
  "spotOrForward",
  "originRegion",
  "deliveryRegion",
  "tradeTermCodes",
  "specValues",
  "isIncomplete",
  "missingFields",
  "updatedAt",
  "lastTimelineAt",
  "createdAt",
] as const;

const PACKAGE_PUBLIC_KEYS = [
  "id",
  "label",
  "leadTimeText",
  "leadTimeDaysMin",
  "leadTimeDaysMax",
  "moq",
  "currency",
  "unitPriceAmount",
  "unitPriceQuote",
  "unitPriceAllIn",
  "paymentMethod",
  "sortOrder",
] as const;

export type LeadLike = {
  id: string;
  ownerUserId: string;
  status: string;
  title: string;
  companyName?: string | null;
  contactName?: string | null;
  contactPhone?: string | null;
  contactEmail?: string | null;
  quantityMin?: number | null;
  quantityMax?: number | null;
  targetPrice?: number | null;
  currency: string;
  note?: string | null;
  specValues?: unknown;
  tradeTermCodes?: string[];
  lastTimelineAt?: Date | string | null;
  createdAt?: Date | string;
  updatedAt?: Date | string;
  owner?: { id?: string; name?: string | null; email?: string } | null;
  [key: string]: unknown;
};

export type OfferLike = {
  id: string;
  ownerUserId: string;
  status: string;
  title?: string | null;
  listingCode?: string | null;
  channelName?: string | null;
  goodsForm?: string | null;
  brand?: string | null;
  model?: string | null;
  chassisModel?: string | null;
  memoryLabel?: string | null;
  nicLabel?: string | null;
  gpuCount?: number | null;
  gpuModule?: string | null;
  cpuSpec?: string | null;
  storageSpec?: string | null;
  goodsCondition?: string | null;
  quantityAvailable?: number | null;
  qtyTotal?: number | null;
  spotOrForward?: string | null;
  originRegion?: string | null;
  deliveryRegion?: string | null;
  supplierName?: string | null;
  contactName?: string | null;
  contactPhone?: string | null;
  contactEmail?: string | null;
  note?: string | null;
  tradeTermCodes?: string[];
  specValues?: unknown;
  isIncomplete?: boolean;
  missingFields?: string[];
  lastTimelineAt?: Date | string | null;
  createdAt?: Date | string;
  updatedAt?: Date | string;
  packages?: PackageLike[] | null;
  owner?: { id?: string; name?: string | null; email?: string } | null;
  [key: string]: unknown;
};

export type PackageLike = {
  id: string;
  label?: string | null;
  leadTimeText?: string | null;
  leadTimeDaysMin?: number | null;
  leadTimeDaysMax?: number | null;
  moq?: number | null;
  currency: string;
  unitPriceAmount?: number | null;
  unitPriceQuote?: number | null;
  unitPriceAllIn?: number | null;
  paymentMethod?: string | null;
  sortOrder?: number;
  notes?: string | null;
  [key: string]: unknown;
};

function pick<T extends Record<string, unknown>>(
  obj: T,
  keys: readonly string[],
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of keys) {
    if (key in obj) out[key] = obj[key];
  }
  return out;
}

function ownerDisplayName(
  owner: { name?: string | null; email?: string } | null | undefined,
): string | null {
  if (!owner) return null;
  return owner.name || owner.email || null;
}

/** Fully mask company / supplier names for non-owner non-admin (locked preference). */
export function maskCompanyName(
  value: string | null | undefined,
  opts: { reveal: boolean },
): string | null {
  if (value == null || value === "") return value ?? null;
  if (opts.reveal) return value;
  return COMPANY_NAME_MASK;
}

export function projectLeadForViewer(
  lead: LeadLike,
  ctx: Pick<TradingContext, "userId" | "role" | "isSysAdmin">,
): Record<string, unknown> {
  const full = canViewFullRecord(ctx, lead.ownerUserId);
  if (full) {
    return {
      ...lead,
      ownerDisplayName: ownerDisplayName(lead.owner),
      companyNameMasked: false,
    };
  }

  const projected = pick(lead as Record<string, unknown>, LEAD_PUBLIC_KEYS);
  return {
    ...projected,
    companyName: maskCompanyName(lead.companyName, { reveal: false }),
    companyNameMasked: true,
    ownerDisplayName: ownerDisplayName(lead.owner),
    // Explicitly omit PII
    contactName: undefined,
    contactPhone: undefined,
    contactEmail: undefined,
    note: undefined,
    ownerUserId: undefined,
    owner: undefined,
  };
}

export function projectOfferForViewer(
  offer: OfferLike,
  ctx: Pick<TradingContext, "userId" | "role" | "isSysAdmin">,
): Record<string, unknown> {
  const full = canViewFullRecord(ctx, offer.ownerUserId);
  if (full) {
    return {
      ...offer,
      ownerDisplayName: ownerDisplayName(offer.owner),
      supplierNameMasked: false,
      companyNameMasked: false,
    };
  }

  const projected = pick(offer as Record<string, unknown>, OFFER_PUBLIC_KEYS);
  const packages = (offer.packages ?? []).map((pkg) =>
    pick(pkg as Record<string, unknown>, PACKAGE_PUBLIC_KEYS),
  );

  return {
    ...projected,
    packages,
    supplierName: maskCompanyName(offer.supplierName, { reveal: false }),
    channelName: maskCompanyName(offer.channelName, { reveal: false }),
    supplierNameMasked: true,
    companyNameMasked: true,
    ownerDisplayName: ownerDisplayName(offer.owner),
    contactName: undefined,
    contactPhone: undefined,
    contactEmail: undefined,
    note: undefined,
    ownerUserId: undefined,
    owner: undefined,
    // Contract bodies / INTERNAL timeline never exposed via this helper
    canonicalBodyText: undefined,
    contractSlots: undefined,
  };
}

/** True if a projected payload still contains forbidden PII keys with values. */
export function containsForbiddenPii(payload: Record<string, unknown>): boolean {
  const forbidden = [
    "contactPhone",
    "contactEmail",
    "contactName",
    "note",
    "canonicalBodyText",
  ];
  for (const key of forbidden) {
    const v = payload[key];
    if (v !== undefined && v !== null && v !== "") return true;
  }
  // Unmasked real company/supplier names when mask flag is set
  if (
    payload.companyNameMasked === true &&
    typeof payload.companyName === "string" &&
    payload.companyName !== COMPANY_NAME_MASK &&
    payload.companyName.length > 0
  ) {
    return true;
  }
  if (
    payload.supplierNameMasked === true &&
    typeof payload.supplierName === "string" &&
    payload.supplierName !== COMPANY_NAME_MASK &&
    payload.supplierName.length > 0
  ) {
    return true;
  }
  return false;
}
