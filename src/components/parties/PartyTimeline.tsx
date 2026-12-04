import type { TimelineEventType } from "@prisma/client";

export type PartyTimelineItem = {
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
  ATTACHMENT: "附件",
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

export function PartyTimeline({ entries }: { entries: PartyTimelineItem[] }) {
  if (entries.length === 0) {
    return <p style={{ margin: 0, color: "#6b7280" }}>尚无更新日志。</p>;
  }

  return (
    <ol style={{ listStyle: "none", margin: 0, padding: 0 }}>
      {entries.map((entry) => {
        const actor = entry.actor.name?.trim() || entry.actor.email;
        const kind = EVENT_LABELS[entry.eventType] ?? entry.eventType;
        return (
          <li
            key={entry.id}
            style={{
              padding: "0.75rem 0",
              borderBottom: "1px solid #e5e7eb",
            }}
          >
            <div style={{ fontSize: "0.8rem", color: "#5a6475" }}>
              {formatWhen(entry.createdAt)} · {actor} · {kind}
            </div>
            {entry.title ? (
              <div style={{ marginTop: 4, fontWeight: 600 }}>{entry.title}</div>
            ) : null}
            {entry.body ? (
              <div
                style={{
                  marginTop: 4,
                  whiteSpace: "pre-wrap",
                  color: "#1f2937",
                }}
              >
                {entry.body}
              </div>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}
