import Link from "next/link";
import { notFound } from "next/navigation";
import { ShellPage } from "@/components/ShellPage";
import { SupplyNoteForm } from "@/components/supplies/SupplyNoteForm";
import { SupplyTimeline } from "@/components/supplies/SupplyTimeline";
import { prisma } from "@/lib/db";
import { requireTradingContext } from "@/lib/auth/require";
import { canEditRecords } from "@/lib/trading/permissions";

const PAGE_SIZE = 30;

export default async function SupplyTimelinePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const ctx = await requireTradingContext();
  const { id } = await params;
  const sp = await searchParams;
  const canEdit = canEditRecords(ctx);

  const pageRaw = Number(sp.page || "1");
  const page = Number.isFinite(pageRaw) && pageRaw > 0 ? Math.floor(pageRaw) : 1;
  const skip = (page - 1) * PAGE_SIZE;

  const offer = await prisma.supplyOffer.findUnique({
    where: { id },
    select: {
      id: true,
      title: true,
      brand: true,
      model: true,
      _count: {
        select: { timelineEntries: { where: { voided: false } } },
      },
    },
  });

  if (!offer) notFound();

  const entries = await prisma.tradingTimelineEntry.findMany({
    where: { supplyOfferId: offer.id, voided: false },
    orderBy: { createdAt: "desc" },
    skip,
    take: PAGE_SIZE,
    include: {
      actor: { select: { name: true, email: true } },
    },
  });

  const total = offer._count.timelineEntries;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const headline =
    offer.title?.trim() ||
    [offer.brand, offer.model].filter(Boolean).join(" ") ||
    "货源日志";

  return (
    <ShellPage
      title="更新日志"
      description={`${headline} · 共 ${total} 条`}
    >
      <Link href={`/supplies/${offer.id}`} className="party-back">
        ← 返回详情
      </Link>

      <section className="party-section timeline-compose-sticky">
        <h2 className="party-section__title">写日志</h2>
        <SupplyNoteForm supplyOfferId={offer.id} canEdit={canEdit} />
      </section>

      <section className="party-section">
        <h2 className="party-section__title">全部记录</h2>
        <SupplyTimeline entries={entries} />
        {totalPages > 1 ? (
          <nav className="timeline-pager" aria-label="日志分页">
            {page > 1 ? (
              <Link
                href={`/supplies/${offer.id}/timeline?page=${page - 1}`}
                className="btn-secondary btn-secondary--compact"
              >
                上一页
              </Link>
            ) : (
              <span className="muted">上一页</span>
            )}
            <span className="timeline-pager__meta">
              {page} / {totalPages}
            </span>
            {page < totalPages ? (
              <Link
                href={`/supplies/${offer.id}/timeline?page=${page + 1}`}
                className="btn-secondary btn-secondary--compact"
              >
                下一页
              </Link>
            ) : (
              <span className="muted">下一页</span>
            )}
          </nav>
        ) : null}
      </section>
    </ShellPage>
  );
}
