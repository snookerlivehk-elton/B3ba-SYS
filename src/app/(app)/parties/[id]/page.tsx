import Link from "next/link";
import { notFound } from "next/navigation";
import { ShellPage } from "@/components/ShellPage";
import { TimelinePreviewHeader } from "@/components/TimelinePreview";
import { PartyEditForm } from "@/components/parties/PartyEditForm";
import { PartyTimeline } from "@/components/parties/PartyTimeline";
import { prisma } from "@/lib/db";
import { requireTradingContext } from "@/lib/auth/require";
import { canEditRecords } from "@/lib/trading/permissions";
import { PARTY_ROLE_LABELS } from "@/lib/trading/statusLabels";

const TIMELINE_PREVIEW = 5;

export default async function PartyDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await requireTradingContext();
  const { id } = await params;
  const canEdit = canEditRecords(ctx);

  const party = await prisma.party.findUnique({
    where: { id },
    include: {
      createdBy: { select: { name: true, email: true } },
      timelineEntries: {
        where: { voided: false },
        orderBy: { createdAt: "desc" },
        take: TIMELINE_PREVIEW,
        include: {
          actor: { select: { name: true, email: true } },
        },
      },
      _count: {
        select: {
          timelineEntries: { where: { voided: false } },
        },
      },
    },
  });

  if (!party) notFound();

  const creator = party.createdBy.name?.trim() || party.createdBy.email;
  const timelineTotal = party._count.timelineEntries;

  return (
    <ShellPage
      title={party.name}
      description={`${PARTY_ROLE_LABELS[party.role]} · 建立者 ${creator}`}
    >
      <Link href="/parties" className="party-back">
        ← 返回名单
      </Link>

      <section className="party-section">
        <h2 className="party-section__title">基本资料</h2>
        <PartyEditForm
          key={party.updatedAt.toISOString()}
          party={party}
          canEdit={canEdit}
        />
      </section>

      <section className="party-section">
        <h2 className="party-section__title">更新日志</h2>
        <TimelinePreviewHeader
          href={`/parties/${party.id}/timeline`}
          totalCount={timelineTotal}
          previewCount={TIMELINE_PREVIEW}
        />
        <PartyTimeline entries={party.timelineEntries} />
      </section>
    </ShellPage>
  );
}
