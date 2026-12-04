import {
  INCOMPLETE_BADGE_LABEL,
  incompleteCreatorReminder,
} from "@/lib/trading/saveGate";

export function IncompleteBadge({
  creatorDisplayName,
  missingFields,
  compact = false,
}: {
  creatorDisplayName: string;
  missingFields?: string[];
  compact?: boolean;
}) {
  return (
    <div className={compact ? "supply-badge supply-badge--compact" : "supply-badge"}>
      <span className="supply-badge__label">{INCOMPLETE_BADGE_LABEL}</span>
      {!compact ? (
        <>
          <p className="supply-badge__remind">
            {incompleteCreatorReminder(creatorDisplayName)}
          </p>
          {missingFields && missingFields.length > 0 ? (
            <p className="supply-badge__fields">缺项：{missingFields.join("、")}</p>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
