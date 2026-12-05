import {
  TradingTimeline,
  type TradingTimelineItem,
} from "@/components/TradingTimeline";

export type SupplyTimelineItem = TradingTimelineItem;

export function SupplyTimeline({ entries }: { entries: SupplyTimelineItem[] }) {
  return <TradingTimeline entries={entries} />;
}
