import Link from "next/link";
import { IncludeArchivedSoldToggle } from "@/components/IncludeArchivedSoldToggle";
import { ShellPage } from "@/components/ShellPage";
import { IncompleteBadge } from "@/components/supplies/IncompleteBadge";
import { prisma } from "@/lib/db";
import { requireTradingContext } from "@/lib/auth/require";
import {
  INCLUDE_ARCHIVED_SOLD_PARAM,
  parseIncludeArchivedSold,
  supplyListStatusWhere,
} from "@/lib/trading/activeStatusFilter";
import { canEditRecords } from "@/lib/trading/permissions";
import { SUPPLY_STATUS_LABELS } from "@/lib/trading/statusLabels";
import { traceSupplyCreate } from "@/lib/trading/supplyCreateTrace";

export default async function SuppliesPage({
  searchParams,
}: {
  searchParams: Promise<{ includeArchivedSold?: string }>;
}) {
  const ctx = await requireTradingContext();
  const canEdit = canEditRecords(ctx);
  const sp = await searchParams;
  const includeArchivedSold = parseIncludeArchivedSold(
    sp.includeArchivedSold ?? sp[INCLUDE_ARCHIVED_SOLD_PARAM],
  );

  const [offers, hiddenCount] = await Promise.all([
    prisma.supplyOffer.findMany({
      where: supplyListStatusWhere(includeArchivedSold),
      orderBy: [{ updatedAt: "desc" }, { createdAt: "desc" }],
      include: {
        party: { select: { name: true } },
        createdBy: { select: { name: true, email: true } },
      },
    }),
    includeArchivedSold
      ? Promise.resolve(0)
      : prisma.supplyOffer.count({
          where: { status: { in: ["SOLD", "CLOSED"] } },
        }),
  ]);

  const hot = offers.filter((o) => o.status === "HOT");
  const newest = offers;

  await traceSupplyCreate({
    requestId: crypto.randomUUID(),
    step: "list_render",
    userId: ctx.userId,
    email: ctx.email,
    includeArchivedSold,
    shown: offers.map((offer) => ({
      recordCode: offer.recordCode,
      status: offer.status,
      title: offer.title,
    })),
    hiddenSoldClosed: hiddenCount,
  });

  return (
    <ShellPage
      title="货源"
      description="状态：在售／热门／已售／封存。必选 Party；Save Gate §5.2b；模版备注 ≠ 时间轴日志。"
    >
      <div className="party-toolbar">
        <div className="party-toolbar__row">
          <p className="party-toolbar__meta">
            共 {offers.length} 笔
            {hot.length > 0 ? ` · 热门 ${hot.length}` : ""}
            {!includeArchivedSold && hiddenCount > 0
              ? ` · 已隐藏封存／已售 ${hiddenCount}`
              : ""}
            {!canEdit ? " · 唯读" : ""}
          </p>
          <IncludeArchivedSoldToggle
            pathname="/supplies"
            includeArchivedSold={includeArchivedSold}
          />
        </div>
        {canEdit ? (
          <Link href="/supplies/new" className="btn-primary">
            ＋ 建立货源
          </Link>
        ) : null}
      </div>

      {offers.length === 0 ? (
        <p className="muted">
          {includeArchivedSold
            ? "尚无货源。请先建立 Party，再新增货源。"
            : hiddenCount > 0
              ? "目前仅有封存／已售货源。打开「含封存／已售」可查看。"
              : "尚无货源。请先建立 Party，再新增货源。"}
        </p>
      ) : (
        <>
          {hot.length > 0 ? (
            <section className="party-section">
              <h2 className="party-section__title">热门</h2>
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
    recordCode: string;
    title: string | null;
    status: keyof typeof SUPPLY_STATUS_LABELS;
    brand: string | null;
    model: string | null;
    goodsForm: string | null;
    quantityAvailable: number | null;
    isIncomplete: boolean;
    updatedAt: Date;
    party: { name: string };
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
          <span className="party-card__name">
            <span className="record-code">{offer.recordCode}</span>
            {headline}
          </span>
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
          {offer.party.name}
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
