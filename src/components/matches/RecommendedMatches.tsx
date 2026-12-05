import Link from "next/link";
import type { MatchRecommendationItem } from "@/lib/trading/matchRecommendations";

function formatScore(score: number): string {
  return Number.isInteger(score) ? String(score) : score.toFixed(1);
}

export function RecommendedMatches({
  items,
  emptyHint,
  canEdit,
  counterpartNoun,
}: {
  items: MatchRecommendationItem[];
  emptyHint?: string;
  canEdit: boolean;
  /** 「客源」when listing from supply; 「货源」from customer. */
  counterpartNoun: "客源" | "货源";
}) {
  return (
    <div className="match-recommend">
      {items.length === 0 ? (
        <p className="muted">
          {emptyHint ?? `暂无推荐${counterpartNoun}（已排除进行中洽谈对方；封存／已售默认不列）。`}
        </p>
      ) : (
        <ul className="party-list">
          {items.map((item) => (
            <li key={item.id} className="match-recommend__item">
              <div className="match-recommend__row">
                <Link href={item.detailHref} className="match-recommend__link">
                  <span className="match-recommend__title">{item.label}</span>
                  <span className="match-recommend__meta">
                    {item.statusLabel} · 分 {formatScore(item.score)}
                  </span>
                </Link>
                {canEdit ? (
                  <Link
                    href={item.createDealHref}
                    className="btn-secondary match-recommend__deal"
                  >
                    建洽谈
                  </Link>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
