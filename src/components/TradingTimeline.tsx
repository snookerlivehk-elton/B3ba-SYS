import Link from "next/link";
import type { TimelineEventType } from "@prisma/client";
import { formatHongKongDateTime } from "@/lib/format/hongKongDateTime";

/** Matches Deal sync marker used by 洽谈 (#16); inert until such rows exist. */
const DEAL_RELATED_ENTITY_TYPE = "DEAL";

export type TradingTimelineItem = {
  id: string;
  eventType: TimelineEventType;
  title: string | null;
  body: string | null;
  createdAt: Date;
  actor: { name: string | null; email: string };
  /** Optional suffix after actor · kind (e.g. Deal sync marker). */
  metaSuffix?: string | null;
  relatedEntityType?: string | null;
  relatedEntityId?: string | null;
};

const EVENT_LABELS: Partial<Record<TimelineEventType, string>> = {
  CREATED: "建立",
  FIELD_CHANGE: "栏位变更",
  STATUS_CHANGE: "状态变更",
  NOTE: "日志",
  TEMPLATE_NOTE_CHANGE: "模版备注",
  ATTACHMENT: "附件",
  CONTRACT_TEXT_CONFIRM: "合约确认",
  CONTRACT_COMPARE: "合约比对",
  SPEC_TEXT_CONFIRM: "规格确认",
  SYSTEM: "系统",
};

export function TradingTimeline({
  entries,
  emptyMessage = "尚无更新日志。",
}: {
  entries: TradingTimelineItem[];
  emptyMessage?: string;
}) {
  if (entries.length === 0) {
    return <p className="muted">{emptyMessage}</p>;
  }

  return (
    <ol className="party-list">
      {entries.map((entry) => {
        const actor = entry.actor.name?.trim() || entry.actor.email;
        const kind = EVENT_LABELS[entry.eventType] ?? entry.eventType;
        return (
          <li key={entry.id} className="supply-timeline__item">
            <div className="supply-timeline__meta">
              {formatHongKongDateTime(entry.createdAt)}
              <br />
              {actor} · {kind}
              {entry.metaSuffix ? entry.metaSuffix : null}
            </div>
            {entry.title ? (
              <div className="supply-timeline__title">{entry.title}</div>
            ) : null}
            {entry.body ? (
              <div className="supply-timeline__body">{entry.body}</div>
            ) : null}
            {entry.relatedEntityType === DEAL_RELATED_ENTITY_TYPE &&
            entry.relatedEntityId ? (
              <div className="supply-timeline__deal-link">
                <Link href={`/deals/${entry.relatedEntityId}`}>
                  查看洽谈 →
                </Link>
              </div>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}
