import Link from "next/link";
import type { DealStatus } from "@prisma/client";
import {
  DEAL_STATUS_LABELS,
  formatDealHeader,
} from "@/lib/trading/dealLabels";

export type ActiveDealSummaryItem = {
  id: string;
  status: DealStatus;
  supplyLabel: string;
  customerLabels: string[];
  updatedAt: Date;
};

function formatWhen(date: Date): string {
  return new Intl.DateTimeFormat("zh-HK", {
    timeZone: "Asia/Hong_Kong",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function ActiveDealsSummary({
  deals,
  newHref,
  canEdit,
  emptyHint,
}: {
  deals: ActiveDealSummaryItem[];
  newHref: string;
  canEdit: boolean;
  emptyHint?: string;
}) {
  return (
    <div className="deal-summary">
      {deals.length === 0 ? (
        <p className="muted">{emptyHint ?? "尚无进行中洽谈。"}</p>
      ) : (
        <ul className="party-list">
          {deals.map((deal) => (
            <li key={deal.id} className="deal-summary__item">
              <Link href={`/deals/${deal.id}`} className="deal-summary__link">
                <span className="deal-summary__title">
                  {formatDealHeader({
                    supplyLabel: deal.supplyLabel,
                    customerLabels: deal.customerLabels,
                  })}
                </span>
                <span className="deal-summary__meta">
                  {DEAL_STATUS_LABELS[deal.status]} · {formatWhen(deal.updatedAt)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      {canEdit ? (
        <div className="party-actions" style={{ marginTop: "0.75rem" }}>
          <Link href={newHref} className="btn-secondary">
            新建洽谈
          </Link>
        </div>
      ) : null}
    </div>
  );
}
