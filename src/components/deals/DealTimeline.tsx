import {
  TradingTimeline,
  type TradingTimelineItem,
} from "@/components/TradingTimeline";

export type DealTimelineItem = TradingTimelineItem & {
  titleTag?: string | null;
  syncedToLinked?: boolean;
};

export function DealTimeline({ entries }: { entries: DealTimelineItem[] }) {
  const mapped: TradingTimelineItem[] = entries.map((entry) => ({
    ...entry,
    metaSuffix: entry.syncedToLinked ? " · 已同步货／客" : null,
  }));

  return (
    <TradingTimeline entries={mapped} emptyMessage="尚无洽谈日志。" />
  );
}
