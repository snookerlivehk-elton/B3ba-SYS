/**
 * Deal（洽談）update-log planners + sync helpers.
 */

import type { DealStatus, TimelineEventType } from "@prisma/client";
import { formatNoteEntryTitle } from "./noteTitleTags";
import { DEAL_STATUS_LABELS } from "./dealLabels";

export const DEAL_RELATED_ENTITY_TYPE = "DEAL" as const;

export type AppendDealUpdateLogInput = {
  dealId: string;
  eventType: TimelineEventType;
  actorUserId: string;
  actorDisplayName: string;
  title?: string | null;
  body?: string | null;
  titleTag?: string | null;
  diff?: Record<string, unknown> | null;
  syncedToLinked?: boolean;
};

/** Synced copy onto supply／customer TradingTimelineEntry. */
export type SyncedLinkedNoteInput = {
  subjectType: "SUPPLY_OFFER" | "CUSTOMER_LEAD";
  supplyOfferId?: string;
  customerLeadId?: string;
  eventType: "NOTE";
  actorUserId: string;
  actorDisplayName: string;
  title: string;
  body: string;
  titleTag: string | null;
  relatedEntityType: typeof DEAL_RELATED_ENTITY_TYPE;
  relatedEntityId: string;
  diff: Record<string, unknown>;
};

export function planDealCreatedLog(args: {
  dealId: string;
  actorUserId: string;
  actorDisplayName: string;
  supplyLabel: string;
  customerLabels: string[];
}): AppendDealUpdateLogInput {
  const customers = args.customerLabels.join("／") || "（无）";
  return {
    dealId: args.dealId,
    eventType: "CREATED",
    actorUserId: args.actorUserId,
    actorDisplayName: args.actorDisplayName,
    title: `建立洽谈 · 货 ${args.supplyLabel} × 客 ${customers}`,
    body: null,
    diff: {
      supplyLabel: args.supplyLabel,
      customerLabels: args.customerLabels,
      createdBy: args.actorDisplayName,
    },
  };
}

export function planDealStatusChangeLog(args: {
  dealId: string;
  actorUserId: string;
  actorDisplayName: string;
  from: DealStatus;
  to: DealStatus;
}): AppendDealUpdateLogInput {
  return {
    dealId: args.dealId,
    eventType: "STATUS_CHANGE",
    actorUserId: args.actorUserId,
    actorDisplayName: args.actorDisplayName,
    title: `状态 ${DEAL_STATUS_LABELS[args.from]} → ${DEAL_STATUS_LABELS[args.to]} · ${args.actorDisplayName}`,
    body: null,
    diff: {
      field: "status",
      from: args.from,
      to: args.to,
      fromLabel: DEAL_STATUS_LABELS[args.from],
      toLabel: DEAL_STATUS_LABELS[args.to],
      changedBy: args.actorDisplayName,
    },
  };
}

export function planDealNoteLog(args: {
  dealId: string;
  actorUserId: string;
  actorDisplayName: string;
  body: string;
  titleTag?: string | null;
  syncToLinked?: boolean;
}): AppendDealUpdateLogInput {
  const titleTag = args.titleTag?.trim() || null;
  return {
    dealId: args.dealId,
    eventType: "NOTE",
    actorUserId: args.actorUserId,
    actorDisplayName: args.actorDisplayName,
    title: formatNoteEntryTitle({
      actorDisplayName: args.actorDisplayName,
      titleTag,
    }),
    body: args.body,
    titleTag,
    syncedToLinked: Boolean(args.syncToLinked),
    diff: {
      kind: "timeline_note",
      authoredBy: args.actorDisplayName,
      titleTag,
      syncToLinked: Boolean(args.syncToLinked),
    },
  };
}

/** Title for mirrored NOTE on supply／customer timelines. */
export function formatSyncedDealNoteTitle(args: {
  actorDisplayName: string;
  titleTag?: string | null;
}): string {
  const tag = args.titleTag?.trim();
  if (tag) return `洽谈 · ${tag} · ${args.actorDisplayName}`;
  return `洽谈 · ${args.actorDisplayName}`;
}

/**
 * Plan TradingTimelineEntry copies for linked supply + the deal's customer line(s).
 * Per-customer Deals pass a single customerLeadId so sync stays scoped.
 * relatedEntityType/Id point back to the Deal.
 */
export function planSyncedLinkedNotes(args: {
  dealId: string;
  supplyOfferId: string;
  customerLeadIds: string[];
  actorUserId: string;
  actorDisplayName: string;
  body: string;
  titleTag?: string | null;
}): SyncedLinkedNoteInput[] {
  const titleTag = args.titleTag?.trim() || null;
  const title = formatSyncedDealNoteTitle({
    actorDisplayName: args.actorDisplayName,
    titleTag,
  });
  const baseDiff = {
    kind: "deal_synced_note",
    dealId: args.dealId,
    authoredBy: args.actorDisplayName,
    titleTag,
  };

  const rows: SyncedLinkedNoteInput[] = [
    {
      subjectType: "SUPPLY_OFFER",
      supplyOfferId: args.supplyOfferId,
      eventType: "NOTE",
      actorUserId: args.actorUserId,
      actorDisplayName: args.actorDisplayName,
      title,
      body: args.body,
      titleTag,
      relatedEntityType: DEAL_RELATED_ENTITY_TYPE,
      relatedEntityId: args.dealId,
      diff: { ...baseDiff, mirrorTarget: "SUPPLY_OFFER" },
    },
  ];

  for (const customerLeadId of args.customerLeadIds) {
    rows.push({
      subjectType: "CUSTOMER_LEAD",
      customerLeadId,
      eventType: "NOTE",
      actorUserId: args.actorUserId,
      actorDisplayName: args.actorDisplayName,
      title,
      body: args.body,
      titleTag,
      relatedEntityType: DEAL_RELATED_ENTITY_TYPE,
      relatedEntityId: args.dealId,
      diff: { ...baseDiff, mirrorTarget: "CUSTOMER_LEAD" },
    });
  }

  return rows;
}
