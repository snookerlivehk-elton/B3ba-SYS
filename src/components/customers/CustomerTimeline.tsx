import {
  TradingTimeline,
  type TradingTimelineItem,
} from "@/components/TradingTimeline";

export type CustomerTimelineItem = TradingTimelineItem;

export function CustomerTimeline({
  entries,
}: {
  entries: CustomerTimelineItem[];
}) {
  return <TradingTimeline entries={entries} />;
}
