import Link from "next/link";
import { ShellPage } from "@/components/ShellPage";
import { IncompleteBadge } from "@/components/supplies/IncompleteBadge";
import { prisma } from "@/lib/db";
import { requireTradingContext } from "@/lib/auth/require";
import { canEditRecords } from "@/lib/trading/permissions";
import {
  PARTY_ROLE_LABELS,
  SUPPLY_STATUS_LABELS,
} from "@/lib/trading/statusLabels";

export default async function SuppliesPage() {
  const ctx = await requireTradingContext();
  const canEdit = canEditRecords(ctx);

  const offers = await prisma.supplyOffer.findMany({
    orderBy: [{ updatedAt: "desc" }, { createdAt: "desc" }],
    include: {
      party: { select: { name: true, role: true } },
      createdBy: { select: { name: true, email: true } },
    },
  });

  const hot = offers.filter((o) => o.status === "HOT");
  const newest = offers;

  return (
    <ShellPage
      title="货源"
      description="状态：现行盘／热门盘／已售／封盘。必选 Party；Save Gate §5.2b；模版备注 ≠ 时间轴日志。"
    >
      <div className="party-toolbar">
        <p className="party-toolbar__meta">
          共 {offers.length} 笔
          {hot.length > 0 ? ` · 热门 ${hot.length}` : ""}
          {!canEdit ? " · 唯读" : ""}
        </p>
        {canEdit ? (
          <Link href="/supplies/new" className="btn-primary">
            ＋ 建立货源
          </Link>
        ) : null}
      </div>

      {offers.length === 0 ? (
        <p className="muted">尚无货源。请先建立 Party，再新增货源。</p>
      ) : (
        <>
          {hot.length > 0 ? (
            <section className="party-section">
              <h2 className="party-section__title">热门盘</h2>
              <ul className="party-list">
                {hot.map((offer) => (
                  <SupplyCard key={`hot-${offer.id}`} offer={offer} />
                ))}
              </ul>
            </section>
          ) : null}

          <section className="party-section">
            <h2 className="party-section__title">最新</h2>
            <ul className="party-list">
              {newest.map((offer) => (
                <SupplyCard key={offer.id} offer={offer} />
              ))}
            </ul>
          </section>
        </>
      )}
    </ShellPage>
  );
}

function SupplyCard({
  offer,
}: {
  offer: {
    id: string;
    title: string | null;
    status: keyof typeof SUPPLY_STATUS_LABELS;
    brand: string | null;
    model: string | null;
    goodsForm: string | null;
    quantityAvailable: number | null;
    isIncomplete: boolean;
    updatedAt: Date;
    party: { name: string; role: keyof typeof PARTY_ROLE_LABELS };
    createdBy: { name: string | null; email: string };
  };
}) {
  const creator = offer.createdBy.name?.trim() || offer.createdBy.email;
  const headline =
    offer.title?.trim() ||
    [offer.brand, offer.model].filter(Boolean).join(" ") ||
    offer.goodsForm ||
    "（无标题）";
  const subBits = [
    offer.goodsForm,
    offer.quantityAvailable != null ? `可售 ${offer.quantityAvailable}` : null,
  ].filter(Boolean);

  return (
    <li>
      <Link href={`/supplies/${offer.id}`} className="party-card">
        <div className="party-card__row">
          <span className="party-card__name">{headline}</span>
          <span
            className={
              offer.status === "HOT"
                ? "party-card__role supply-status--hot"
                : "party-card__role"
            }
          >
            {SUPPLY_STATUS_LABELS[offer.status]}
          </span>
        </div>
        {offer.isIncomplete ? (
          <div style={{ marginTop: "0.4rem" }}>
            <IncompleteBadge creatorDisplayName={creator} compact />
          </div>
        ) : null}
        <div className="party-card__meta">
          {offer.party.name}（{PARTY_ROLE_LABELS[offer.party.role]}）
          {subBits.length > 0 ? ` · ${subBits.join(" · ")}` : ""}
        </div>
        <div className="party-card__sub">
          发起人 {creator} · 更新{" "}
          {new Intl.DateTimeFormat("zh-HK", {
            timeZone: "Asia/Hong_Kong",
            month: "2-digit",
            day: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
            hour12: false,
          }).format(offer.updatedAt)}
        </div>
      </Link>
    </li>
  );
}
