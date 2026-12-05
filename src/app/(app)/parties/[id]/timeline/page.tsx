import Link from "next/link";
import { notFound } from "next/navigation";
import { ShellPage } from "@/components/ShellPage";
import { PartyNoteForm } from "@/components/parties/PartyNoteForm";
import { PartyTimeline } from "@/components/parties/PartyTimeline";
import { prisma } from "@/lib/db";
import { requireTradingContext } from "@/lib/auth/require";
import { canEditRecords } from "@/lib/trading/permissions";
import {
  parsePartyReturnContext,
  partyDetailHref,
  partyTimelineHref,
} from "@/lib/trading/partyReturnNav";

const PAGE_SIZE = 30;

export default async function PartyTimelinePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ page?: string; from?: string; fromId?: string }>;
}) {
  const ctx = await requireTradingContext();
  const { id } = await params;
  const sp = await searchParams;
  const returnCtx = parsePartyReturnContext(sp);
  const canEdit = canEditRecords(ctx);

  const pageRaw = Number(sp.page || "1");
  const page = Number.isFinite(pageRaw) && pageRaw > 0 ? Math.floor(pageRaw) : 1;
  const skip = (page - 1) * PAGE_SIZE;

  const party = await prisma.party.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      _count: {
        select: { timelineEntries: { where: { voided: false } } },
      },
    },
  });

  if (!party) notFound();

  const entries = await prisma.tradingTimelineEntry.findMany({
    where: { partyId: party.id, voided: false },
    orderBy: { createdAt: "desc" },
    skip,
    take: PAGE_SIZE,
    include: {
      actor: { select: { name: true, email: true } },
    },
  });

  const total = party._count.timelineEntries;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <ShellPage
      title="更新日志"
      description={`${party.name} · 共 ${total} 条`}
    >
      <Link
        href={partyDetailHref(party.id, returnCtx)}
        className="party-back"
      >
        ← 返回详情
      </Link>

      <section className="party-section timeline-compose-sticky">
        <h2 className="party-section__title">写日志</h2>
        <PartyNoteForm partyId={party.id} canEdit={canEdit} />
      </section>

      <section className="party-section">
        <h2 className="party-section__title">全部记录</h2>
        <PartyTimeline entries={entries} />
        {totalPages > 1 ? (
          <nav className="timeline-pager" aria-label="日志分页">
            {page > 1 ? (
              <Link
                href={partyTimelineHref(party.id, {
                  page: page - 1,
                  returnCtx,
                })}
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
                href={partyTimelineHref(party.id, {
                  page: page + 1,
                  returnCtx,
                })}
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
