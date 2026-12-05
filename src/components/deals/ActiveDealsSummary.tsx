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
  /** When listing under a supply, emphasize per-customer cards. */
  emphasize = "pair",
}: {
  deals: ActiveDealSummaryItem[];
  newHref: string;
  canEdit: boolean;
  emptyHint?: string;
  emphasize?: "pair" | "customer" | "supply";
}) {
  return (
    <div className="deal-summary">
      {deals.length === 0 ? (
        <p className="muted">{emptyHint ?? "尚无进行中洽谈。"}</p>
      ) : (
        <ul className="party-list">
          {deals.map((deal) => {
            const customer = deal.customerLabels[0] || "（无客源）";
            const title =
              emphasize === "customer"
                ? `客 · ${customer}`
                : emphasize === "supply"
                  ? `货 · ${deal.supplyLabel}`
                  : formatDealHeader({
                      supplyLabel: deal.supplyLabel,
                      customerLabels: deal.customerLabels.slice(0, 1),
                    });
            return (
              <li key={deal.id} className="deal-summary__item">
                <Link href={`/deals/${deal.id}`} className="deal-summary__link">
                  <span className="deal-summary__title">{title}</span>
                  <span className="deal-summary__meta">
                    {DEAL_STATUS_LABELS[deal.status]} ·{" "}
                    {formatWhen(deal.updatedAt)}
                    {emphasize === "customer"
                      ? ` · 货 ${deal.supplyLabel}`
                      : emphasize === "supply"
                        ? ` · 客 ${customer}`
                        : ""}
                  </span>
                </Link>
              </li>
            );
          })}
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
