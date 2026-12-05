import {
  INCOMPLETE_BADGE_LABEL,
  incompleteCreatorReminder,
} from "@/lib/trading/saveGate";
import { CUSTOMER_FIELD_LABELS } from "@/lib/trading/customerFields";
import { SUPPLY_FIELD_LABELS } from "@/lib/trading/supplyFields";

const EXTRA_MISSING_LABELS: Record<string, string> = {
  brandOrModel: "品牌或型号",
};

function missingFieldLabel(key: string): string {
  return (
    EXTRA_MISSING_LABELS[key] ||
    SUPPLY_FIELD_LABELS[key as keyof typeof SUPPLY_FIELD_LABELS] ||
    CUSTOMER_FIELD_LABELS[key as keyof typeof CUSTOMER_FIELD_LABELS] ||
    key
  );
}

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
            <p className="supply-badge__fields">
              缺项：{missingFields.map(missingFieldLabel).join("、")}
            </p>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
