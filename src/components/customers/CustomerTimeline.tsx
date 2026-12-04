import type { TimelineEventType } from "@prisma/client";

export type CustomerTimelineItem = {
  id: string;
  eventType: TimelineEventType;
  title: string | null;
  body: string | null;
  createdAt: Date;
  actor: { name: string | null; email: string };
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

function formatWhen(date: Date): string {
  return new Intl.DateTimeFormat("zh-HK", {
    timeZone: "Asia/Hong_Kong",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(date);
}

export function CustomerTimeline({
  entries,
}: {
  entries: CustomerTimelineItem[];
}) {
  if (entries.length === 0) {
    return <p className="muted">尚无更新日志。</p>;
  }

  return (
    <ol className="party-list">
      {entries.map((entry) => {
        const actor = entry.actor.name?.trim() || entry.actor.email;
        const kind = EVENT_LABELS[entry.eventType] ?? entry.eventType;
        return (
          <li key={entry.id} className="supply-timeline__item">
            <div className="supply-timeline__meta">
              {formatWhen(entry.createdAt)}
              <br />
              {actor} · {kind}
            </div>
            {entry.title ? (
              <div className="supply-timeline__title">{entry.title}</div>
            ) : null}
            {entry.body ? (
              <div className="supply-timeline__body">{entry.body}</div>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}
