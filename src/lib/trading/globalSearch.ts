/**
 * Global keyword search (ILIKE MVP, 2026-12-05):
 * supplies／customers fields + remarks, parties, timeline notes,
 * attachment names, confirmed OCR／SPEC／contract text.
 * Optional Deal scope narrows to that deal’s supply／customer／party graph.
 *
 * Snooker lock 2026-12-06: search still returns disabled parties and
 * archived／sold supplies／archived customers. List defaults + party pickers
 * exclude them; search results stay navigable.
 */

import { prisma } from "@/lib/db";
import {
  customerDisplayLabel,
  formatDealHeader,
  supplyDisplayLabel,
} from "./dealLabels";
import {
  CUSTOMER_STATUS_LABELS,
  SUPPLY_STATUS_LABELS,
} from "./statusLabels";

export const GLOBAL_SEARCH_LIMIT_PER_TYPE = 12;
export const GLOBAL_SEARCH_MAX_RESULTS = 48;
export const GLOBAL_SEARCH_MIN_QUERY = 1;

export type GlobalSearchHitType =
  | "supply"
  | "customer"
  | "party"
  | "timeline"
  | "attachment"
  | "contract"
  | "spec";

export type GlobalSearchHit = {
  type: GlobalSearchHitType;
  id: string;
  title: string;
  snippet: string;
  href: string;
};

export type GlobalSearchDealOption = {
  id: string;
  label: string;
};

export type DealSearchScope = {
  dealId: string;
  supplyOfferIds: string[];
  customerLeadIds: string[];
  partyIds: string[];
};

const HIT_TYPE_LABELS: Record<GlobalSearchHitType, string> = {
  supply: "货源",
  customer: "客源",
  party: "联络人",
  timeline: "时间轴",
  attachment: "附件",
  contract: "合约文字",
  spec: "SPEC／BOM",
};

/** Strip LIKE wildcards so Prisma `contains` stays literal ILIKE. */
export function sanitizeSearchQuery(raw: string): string {
  return raw
    .trim()
    .replace(/[%_\\]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
}

export function searchHitTypeLabel(type: GlobalSearchHitType): string {
  return HIT_TYPE_LABELS[type];
}

/** Snippet around first case-insensitive match; falls back to leading text. */
export function makeSnippet(
  text: string | null | undefined,
  query: string,
  radius = 42,
): string {
  const hay = String(text ?? "")
    .replace(/\s+/g, " ")
    .trim();
  if (!hay) return "";
  const q = query.trim();
  if (!q) {
    return hay.length > radius * 2
      ? `${hay.slice(0, radius * 2)}…`
      : hay;
  }
  const idx = hay.toLowerCase().indexOf(q.toLowerCase());
  if (idx < 0) {
    return hay.length > radius * 2
      ? `${hay.slice(0, radius * 2)}…`
      : hay;
  }
  const start = Math.max(0, idx - radius);
  const end = Math.min(hay.length, idx + q.length + radius);
  return `${start > 0 ? "…" : ""}${hay.slice(start, end)}${
    end < hay.length ? "…" : ""
  }`;
}

/** Pick the first field that contains the query (case-insensitive). */
export function pickMatchedSnippet(
  fields: Array<string | null | undefined>,
  query: string,
): string {
  const q = query.trim().toLowerCase();
  for (const field of fields) {
    const raw = String(field ?? "").trim();
    if (!raw) continue;
    if (!q || raw.toLowerCase().includes(q)) {
      return makeSnippet(raw, query);
    }
  }
  const first = fields.find((f) => String(f ?? "").trim());
  return makeSnippet(first, query);
}

function ilike(q: string) {
  return { contains: q, mode: "insensitive" as const };
}

function timelineHref(entry: {
  supplyOfferId: string | null;
  customerLeadId: string | null;
  partyId: string | null;
}): string {
  if (entry.supplyOfferId) return `/supplies/${entry.supplyOfferId}/timeline`;
  if (entry.customerLeadId) return `/customers/${entry.customerLeadId}/timeline`;
  if (entry.partyId) return `/parties/${entry.partyId}/timeline`;
  return "/";
}

function subjectHref(args: {
  supplyOfferId?: string | null;
  customerLeadId?: string | null;
  partyId?: string | null;
  kind: "detail" | "attachments";
}): string {
  if (args.supplyOfferId) {
    return args.kind === "attachments"
      ? `/supplies/${args.supplyOfferId}/attachments`
      : `/supplies/${args.supplyOfferId}`;
  }
  if (args.customerLeadId) {
    return args.kind === "attachments"
      ? `/customers/${args.customerLeadId}/attachments`
      : `/customers/${args.customerLeadId}`;
  }
  if (args.partyId) return `/parties/${args.partyId}`;
  return "/";
}

export async function resolveDealSearchScope(
  dealId: string,
): Promise<DealSearchScope | null> {
  const id = dealId.trim();
  if (!id) return null;
  const deal = await prisma.deal.findUnique({
    where: { id },
    select: {
      id: true,
      supplyOfferId: true,
      supplyOffer: { select: { partyId: true } },
      participants: {
        select: {
          customerLeadId: true,
          customerLead: { select: { partyId: true } },
        },
      },
    },
  });
  if (!deal) return null;
  const partyIds = new Set<string>([deal.supplyOffer.partyId]);
  const customerLeadIds = deal.participants.map((p) => p.customerLeadId);
  for (const p of deal.participants) {
    partyIds.add(p.customerLead.partyId);
  }
  return {
    dealId: deal.id,
    supplyOfferIds: [deal.supplyOfferId],
    customerLeadIds,
    partyIds: [...partyIds],
  };
}

export async function listDealsForSearchFilter(): Promise<
  GlobalSearchDealOption[]
> {
  const deals = await prisma.deal.findMany({
    orderBy: [{ updatedAt: "desc" }],
    take: 80,
    select: {
      id: true,
      status: true,
      supplyOffer: {
        select: { title: true, brand: true, model: true },
      },
      participants: {
        select: {
          customerLead: {
            select: { title: true, companyName: true },
          },
        },
        orderBy: { createdAt: "asc" },
        take: 1,
      },
    },
  });

  return deals.map((d) => {
    const supplyLabel = supplyDisplayLabel(d.supplyOffer);
    const customerLabels = d.participants.map((p) =>
      customerDisplayLabel(p.customerLead),
    );
    const header = formatDealHeader({ supplyLabel, customerLabels });
    const status = d.status === "CONTINUE" ? "继续" : "终止";
    return { id: d.id, label: `${header} · ${status}` };
  });
}

export async function runGlobalSearch(args: {
  query: string;
  dealId?: string | null;
}): Promise<{
  query: string;
  hits: GlobalSearchHit[];
  scope: DealSearchScope | null;
  truncated: boolean;
}> {
  const query = sanitizeSearchQuery(args.query);
  if (query.length < GLOBAL_SEARCH_MIN_QUERY) {
    return { query, hits: [], scope: null, truncated: false };
  }

  const scope = args.dealId
    ? await resolveDealSearchScope(args.dealId)
    : null;
  // Invalid dealId → empty (do not fall back to unscoped)
  if (args.dealId?.trim() && !scope) {
    return { query, hits: [], scope: null, truncated: false };
  }

  const take = GLOBAL_SEARCH_LIMIT_PER_TYPE;
  const supplyWhere = scope
    ? { id: { in: scope.supplyOfferIds } }
    : undefined;
  const customerWhere = scope
    ? { id: { in: scope.customerLeadIds } }
    : undefined;
  const partyWhere = scope ? { id: { in: scope.partyIds } } : undefined;

  const [
    supplies,
    customers,
    parties,
    timelines,
    attachments,
    contracts,
    specs,
  ] = await Promise.all([
    prisma.supplyOffer.findMany({
      where: {
        AND: [
          ...(supplyWhere ? [supplyWhere] : []),
          {
            OR: [
              { recordCode: ilike(query) },
              { title: ilike(query) },
              { brand: ilike(query) },
              { model: ilike(query) },
              { listingCode: ilike(query) },
              { channelName: ilike(query) },
              { goodsForm: ilike(query) },
              { chassisModel: ilike(query) },
              { memoryLabel: ilike(query) },
              { nicLabel: ilike(query) },
              { gpuModule: ilike(query) },
              { cpuSpec: ilike(query) },
              { storageSpec: ilike(query) },
              { goodsCondition: ilike(query) },
              { supplierName: ilike(query) },
              { contactName: ilike(query) },
              { contactPhone: ilike(query) },
              { contactEmail: ilike(query) },
              { templateNote: ilike(query) },
              { tradeProcessNotes: ilike(query) },
              { trackRecordNote: ilike(query) },
              { urgencyNote: ilike(query) },
              { originRegion: ilike(query) },
              { originCity: ilike(query) },
              { deliveryRegion: ilike(query) },
              { deliveryCity: ilike(query) },
              { party: { name: ilike(query) } },
              { party: { recordCode: ilike(query) } },
            ],
          },
        ],
      },
      orderBy: [{ updatedAt: "desc" }],
      take,
      select: {
        id: true,
        recordCode: true,
        status: true,
        title: true,
        brand: true,
        model: true,
        listingCode: true,
        channelName: true,
        goodsForm: true,
        chassisModel: true,
        memoryLabel: true,
        nicLabel: true,
        gpuModule: true,
        cpuSpec: true,
        storageSpec: true,
        goodsCondition: true,
        supplierName: true,
        contactName: true,
        contactPhone: true,
        contactEmail: true,
        templateNote: true,
        tradeProcessNotes: true,
        trackRecordNote: true,
        urgencyNote: true,
        originRegion: true,
        originCity: true,
        deliveryRegion: true,
        deliveryCity: true,
        party: { select: { name: true, recordCode: true } },
      },
    }),
    prisma.customerLead.findMany({
      where: {
        AND: [
          ...(customerWhere ? [customerWhere] : []),
          {
            OR: [
              { recordCode: ilike(query) },
              { title: ilike(query) },
              { companyName: ilike(query) },
              { brand: ilike(query) },
              { model: ilike(query) },
              { nicLabel: ilike(query) },
              { contactName: ilike(query) },
              { contactPhone: ilike(query) },
              { contactEmail: ilike(query) },
              { templateNote: ilike(query) },
              { party: { name: ilike(query) } },
              { party: { contactName: ilike(query) } },
              { party: { recordCode: ilike(query) } },
            ],
          },
        ],
      },
      orderBy: [{ updatedAt: "desc" }],
      take,
      select: {
        id: true,
        recordCode: true,
        status: true,
        title: true,
        companyName: true,
        brand: true,
        model: true,
        nicLabel: true,
        contactName: true,
        contactPhone: true,
        contactEmail: true,
        templateNote: true,
        party: { select: { name: true, contactName: true, recordCode: true } },
      },
    }),
    prisma.party.findMany({
      // Intentionally no isDisabled filter — search still lists 停用联络人.
      where: {
        AND: [
          ...(partyWhere ? [partyWhere] : []),
          {
            OR: [
              { recordCode: ilike(query) },
              { name: ilike(query) },
              { contactName: ilike(query) },
              { contactPhone: ilike(query) },
              { contactEmail: ilike(query) },
              { address: ilike(query) },
              { remarks: ilike(query) },
            ],
          },
        ],
      },
      orderBy: [{ updatedAt: "desc" }],
      take,
      select: {
        id: true,
        recordCode: true,
        name: true,
        contactName: true,
        contactPhone: true,
        contactEmail: true,
        address: true,
        remarks: true,
        isDisabled: true,
      },
    }),
    prisma.tradingTimelineEntry.findMany({
      where: {
        voided: false,
        eventType: "NOTE",
        AND: [
          ...(scope
            ? [
                {
                  OR: [
                    { supplyOfferId: { in: scope.supplyOfferIds } },
                    { customerLeadId: { in: scope.customerLeadIds } },
                    { partyId: { in: scope.partyIds } },
                  ],
                },
              ]
            : []),
          {
            OR: [{ title: ilike(query) }, { body: ilike(query) }],
          },
        ],
      },
      orderBy: [{ createdAt: "desc" }],
      take,
      select: {
        id: true,
        title: true,
        body: true,
        titleTag: true,
        supplyOfferId: true,
        customerLeadId: true,
        partyId: true,
        supplyOffer: { select: { title: true, brand: true, model: true } },
        customerLead: { select: { title: true, companyName: true } },
        party: { select: { name: true } },
      },
    }),
    prisma.tradingAttachment.findMany({
      where: {
        deletedAt: null,
        AND: [
          ...(scope
            ? [
                {
                  OR: [
                    { supplyOfferId: { in: scope.supplyOfferIds } },
                    { customerLeadId: { in: scope.customerLeadIds } },
                    { partyId: { in: scope.partyIds } },
                  ],
                },
              ]
            : []),
          {
            OR: [{ fileName: ilike(query) }, { displayTitle: ilike(query) }],
          },
        ],
      },
      orderBy: [{ createdAt: "desc" }],
      take,
      select: {
        id: true,
        fileName: true,
        displayTitle: true,
        supplyOfferId: true,
        customerLeadId: true,
        partyId: true,
        supplyOffer: { select: { title: true, brand: true, model: true } },
        customerLead: { select: { title: true, companyName: true } },
        party: { select: { name: true } },
      },
    }),
    prisma.contractTextVersion.findMany({
      where: {
        status: "CONFIRMED",
        bodyText: ilike(query),
        ...(scope
          ? {
              OR: [
                { supplyOfferId: { in: scope.supplyOfferIds } },
                { customerLeadId: { in: scope.customerLeadIds } },
              ],
            }
          : {}),
      },
      orderBy: [{ confirmedAt: "desc" }, { updatedAt: "desc" }],
      take,
      select: {
        id: true,
        role: true,
        bodyText: true,
        supplyOfferId: true,
        customerLeadId: true,
        supplyOffer: { select: { title: true, brand: true, model: true } },
        customerLead: { select: { title: true, companyName: true } },
      },
    }),
    prisma.attachmentTextVersion.findMany({
      where: {
        status: "CONFIRMED",
        bodyText: ilike(query),
        ...(scope
          ? {
              OR: [
                { supplyOfferId: { in: scope.supplyOfferIds } },
                { customerLeadId: { in: scope.customerLeadIds } },
              ],
            }
          : {}),
      },
      orderBy: [{ confirmedAt: "desc" }, { updatedAt: "desc" }],
      take,
      select: {
        id: true,
        bodyText: true,
        supplyOfferId: true,
        customerLeadId: true,
        sourceAttachment: {
          select: { displayTitle: true, fileName: true },
        },
        supplyOffer: { select: { title: true, brand: true, model: true } },
        customerLead: { select: { title: true, companyName: true } },
      },
    }),
  ]);

  const hits: GlobalSearchHit[] = [];

  for (const row of supplies) {
    const supplyStatusBit =
      row.status === "SOLD" || row.status === "CLOSED"
        ? ` · ${SUPPLY_STATUS_LABELS[row.status]}`
        : "";
    hits.push({
      type: "supply",
      id: row.id,
      title: `${row.recordCode} · ${supplyDisplayLabel(row)}${supplyStatusBit}`,
      snippet: pickMatchedSnippet(
        [
          row.recordCode,
          row.title,
          row.brand,
          row.model,
          row.listingCode,
          row.channelName,
          row.goodsForm,
          row.chassisModel,
          row.memoryLabel,
          row.nicLabel,
          row.gpuModule,
          row.cpuSpec,
          row.storageSpec,
          row.goodsCondition,
          row.supplierName,
          row.contactName,
          row.contactPhone,
          row.contactEmail,
          row.templateNote,
          row.tradeProcessNotes,
          row.trackRecordNote,
          row.urgencyNote,
          row.originRegion,
          row.originCity,
          row.deliveryRegion,
          row.deliveryCity,
          row.party.name,
          row.party.recordCode,
        ],
        query,
      ),
      href: `/supplies/${row.id}`,
    });
  }

  for (const row of customers) {
    const customerStatusBit =
      row.status === "ARCHIVED"
        ? ` · ${CUSTOMER_STATUS_LABELS.ARCHIVED}`
        : "";
    hits.push({
      type: "customer",
      id: row.id,
      title: `${row.recordCode} · ${customerDisplayLabel(row)}${customerStatusBit}`,
      snippet: pickMatchedSnippet(
        [
          row.recordCode,
          row.title,
          row.companyName,
          row.brand,
          row.model,
          row.nicLabel,
          row.contactName,
          row.contactPhone,
          row.contactEmail,
          row.templateNote,
          row.party.name,
          row.party.contactName,
          row.party.recordCode,
        ],
        query,
      ),
      href: `/customers/${row.id}`,
    });
  }

  for (const row of parties) {
    hits.push({
      type: "party",
      id: row.id,
      title: `${row.recordCode} · ${row.name}${row.isDisabled ? " · 停用" : ""}`,
      snippet: pickMatchedSnippet(
        [
          row.recordCode,
          row.name,
          row.contactName,
          row.contactPhone,
          row.contactEmail,
          row.address,
          row.remarks,
        ],
        query,
      ),
      href: `/parties/${row.id}`,
    });
  }

  for (const row of timelines) {
    const subject =
      (row.supplyOffer && supplyDisplayLabel(row.supplyOffer)) ||
      (row.customerLead && customerDisplayLabel(row.customerLead)) ||
      row.party?.name ||
      "时间轴";
    const noteTitle =
      [row.titleTag, row.title].filter(Boolean).join(" · ") || "日志";
    hits.push({
      type: "timeline",
      id: row.id,
      title: `${noteTitle} · ${subject}`,
      snippet: pickMatchedSnippet([row.body, row.title], query),
      href: timelineHref(row),
    });
  }

  for (const row of attachments) {
    const subject =
      (row.supplyOffer && supplyDisplayLabel(row.supplyOffer)) ||
      (row.customerLead && customerDisplayLabel(row.customerLead)) ||
      row.party?.name ||
      "附件";
    const name = row.displayTitle?.trim() || row.fileName;
    hits.push({
      type: "attachment",
      id: row.id,
      title: `${name} · ${subject}`,
      snippet: pickMatchedSnippet([row.displayTitle, row.fileName], query),
      href: subjectHref({
        supplyOfferId: row.supplyOfferId,
        customerLeadId: row.customerLeadId,
        partyId: row.partyId,
        kind: row.partyId && !row.supplyOfferId && !row.customerLeadId
          ? "detail"
          : "attachments",
      }),
    });
  }

  for (const row of contracts) {
    const subject =
      (row.supplyOffer && supplyDisplayLabel(row.supplyOffer)) ||
      (row.customerLead && customerDisplayLabel(row.customerLead)) ||
      "合约";
    const role = row.role === "ORIGINAL" ? "原生" : "签回";
    hits.push({
      type: "contract",
      id: row.id,
      title: `${role}合约 · ${subject}`,
      snippet: makeSnippet(row.bodyText, query),
      href: subjectHref({
        supplyOfferId: row.supplyOfferId,
        customerLeadId: row.customerLeadId,
        kind: "detail",
      }),
    });
  }

  for (const row of specs) {
    const subject =
      (row.supplyOffer && supplyDisplayLabel(row.supplyOffer)) ||
      (row.customerLead && customerDisplayLabel(row.customerLead)) ||
      "SPEC";
    const attName =
      row.sourceAttachment?.displayTitle?.trim() ||
      row.sourceAttachment?.fileName ||
      "SPEC／BOM";
    hits.push({
      type: "spec",
      id: row.id,
      title: `${attName} · ${subject}`,
      snippet: makeSnippet(row.bodyText, query),
      href: subjectHref({
        supplyOfferId: row.supplyOfferId,
        customerLeadId: row.customerLeadId,
        kind: "detail",
      }),
    });
  }

  const truncated = hits.length > GLOBAL_SEARCH_MAX_RESULTS;
  return {
    query,
    hits: hits.slice(0, GLOBAL_SEARCH_MAX_RESULTS),
    scope,
    truncated,
  };
}
