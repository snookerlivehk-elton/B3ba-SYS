/**
 * Visibility helpers — product revision 2026-12-05.
 * Default: authenticated members see full records (no R5 company-name mask).
 * Edit gating lives in permissions.canEditRecords (canEdit flag).
 */

import type { TradingContext } from "@/lib/auth/types";
import { canViewRecords } from "./permissions";
import { displayLogValue, formatFieldDiffTitle } from "./logDiffFormat";

export type LeadLike = Record<string, unknown> & {
  id: string;
  createdByUserId?: string;
  ownerUserId?: string;
  partyId?: string;
  companyName?: string | null;
  templateNote?: string | null;
};

export type OfferLike = Record<string, unknown> & {
  id: string;
  createdByUserId?: string;
  ownerUserId?: string;
  partyId?: string;
  supplierName?: string | null;
  companyName?: string | null;
  templateNote?: string | null;
};

export type PartyLike = Record<string, unknown> & {
  id: string;
  name: string;
  role?: string | null;
  createdByUserId?: string;
};

/** Public collaboration: return the record as-is for any authenticated viewer. */
export function projectLeadForViewer(
  lead: LeadLike,
  ctx: Pick<TradingContext, "userId" | "tradingActive">,
): LeadLike {
  if (!canViewRecords(ctx)) {
    throw new Error("Unauthorized");
  }
  return { ...lead };
}

export function projectOfferForViewer(
  offer: OfferLike,
  ctx: Pick<TradingContext, "userId" | "tradingActive">,
): OfferLike {
  if (!canViewRecords(ctx)) {
    throw new Error("Unauthorized");
  }
  return { ...offer };
}

export function projectPartyForViewer(
  party: PartyLike,
  ctx: Pick<TradingContext, "userId" | "tradingActive">,
): PartyLike {
  if (!canViewRecords(ctx)) {
    throw new Error("Unauthorized");
  }
  return { ...party };
}

/**
 * Template-note change log title (≠ timeline NOTE body).
 * Event type stays TEMPLATE_NOTE_CHANGE; actor lives in timeline meta.
 */
export function templateNoteChangeTitle(
  from: string | null | undefined,
  to: string | null | undefined,
): string {
  return formatFieldDiffTitle(
    "模版备注",
    displayLogValue(from),
    displayLogValue(to),
  );
}
