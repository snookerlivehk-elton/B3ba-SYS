/**
 * Server-side keyword search for Deal create pickers.
 * Scales past giant unfiltered lists (hundreds／thousands).
 */

import { prisma } from "@/lib/db";
import { customerDisplayLabel, supplyDisplayLabel } from "./dealLabels";

export const DEAL_SEARCH_LIMIT = 40;
export const DEAL_SEARCH_RECENT = 20;

export type DealSearchOption = {
  id: string;
  label: string;
  meta?: string;
};

function tokens(query: string): string[] {
  return query
    .trim()
    .toLowerCase()
    .split(/[\s,，、]+/)
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 6);
}

/** Loose client／test helper: every token must appear somewhere in haystack. */
export function matchesFuzzyKeywords(
  haystack: string,
  query: string,
): boolean {
  const parts = tokens(query);
  if (parts.length === 0) return true;
  const hay = haystack.toLowerCase();
  return parts.every((t) => hay.includes(t));
}

export async function searchCustomerLeadsForDeal(
  query: string,
): Promise<DealSearchOption[]> {
  const q = query.trim();
  const take = q ? DEAL_SEARCH_LIMIT : DEAL_SEARCH_RECENT;

  const rows = await prisma.customerLead.findMany({
    where: q
      ? {
          OR: [
            { recordCode: { contains: q, mode: "insensitive" } },
            { title: { contains: q, mode: "insensitive" } },
            { companyName: { contains: q, mode: "insensitive" } },
            { contactName: { contains: q, mode: "insensitive" } },
            { contactPhone: { contains: q, mode: "insensitive" } },
            { contactEmail: { contains: q, mode: "insensitive" } },
            { party: { name: { contains: q, mode: "insensitive" } } },
            {
              party: { contactName: { contains: q, mode: "insensitive" } },
            },
            {
              party: { recordCode: { contains: q, mode: "insensitive" } },
            },
          ],
        }
      : undefined,
    orderBy: [{ updatedAt: "desc" }],
    take,
    select: {
      id: true,
      recordCode: true,
      title: true,
      companyName: true,
      contactName: true,
      party: { select: { name: true } },
    },
  });

  return rows.map((row) => {
    const label = `${row.recordCode} · ${customerDisplayLabel(row)}`;
    const metaParts = [row.party.name, row.contactName?.trim() || null].filter(
      Boolean,
    );
    return {
      id: row.id,
      label,
      meta: metaParts.length > 0 ? metaParts.join(" · ") : undefined,
    };
  });
}

export async function searchSupplyOffersForDeal(
  query: string,
): Promise<DealSearchOption[]> {
  const q = query.trim();
  const take = q ? DEAL_SEARCH_LIMIT : DEAL_SEARCH_RECENT;

  const rows = await prisma.supplyOffer.findMany({
    where: q
      ? {
          OR: [
            { recordCode: { contains: q, mode: "insensitive" } },
            { title: { contains: q, mode: "insensitive" } },
            { brand: { contains: q, mode: "insensitive" } },
            { model: { contains: q, mode: "insensitive" } },
            { listingCode: { contains: q, mode: "insensitive" } },
            { supplierName: { contains: q, mode: "insensitive" } },
            { contactName: { contains: q, mode: "insensitive" } },
            { channelName: { contains: q, mode: "insensitive" } },
            { party: { name: { contains: q, mode: "insensitive" } } },
            {
              party: { contactName: { contains: q, mode: "insensitive" } },
            },
            {
              party: { recordCode: { contains: q, mode: "insensitive" } },
            },
          ],
        }
      : undefined,
    orderBy: [{ updatedAt: "desc" }],
    take,
    select: {
      id: true,
      recordCode: true,
      title: true,
      brand: true,
      model: true,
      listingCode: true,
      party: { select: { name: true } },
    },
  });

  return rows.map((row) => {
    const label = `${row.recordCode} · ${supplyDisplayLabel(row)}`;
    const metaParts = [
      row.party.name,
      row.listingCode?.trim() || null,
      [row.brand, row.model].filter(Boolean).join(" ") || null,
    ].filter(Boolean);
    return {
      id: row.id,
      label,
      meta: metaParts.length > 0 ? metaParts.join(" · ") : undefined,
    };
  });
}
