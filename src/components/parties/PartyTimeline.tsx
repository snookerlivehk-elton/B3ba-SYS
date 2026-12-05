import {
  TradingTimeline,
  type TradingTimelineItem,
} from "@/components/TradingTimeline";

export type PartyTimelineItem = TradingTimelineItem;

export function PartyTimeline({ entries }: { entries: PartyTimelineItem[] }) {
  return <TradingTimeline entries={entries} />;
}
