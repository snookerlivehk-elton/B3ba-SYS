import Link from "next/link";
import { notFound } from "next/navigation";
import { ShellPage } from "@/components/ShellPage";
import { TimelinePreviewHeader } from "@/components/TimelinePreview";
import { PartyEditForm } from "@/components/parties/PartyEditForm";
import { PartyTimeline } from "@/components/parties/PartyTimeline";
import { prisma } from "@/lib/db";
import { requireTradingContext } from "@/lib/auth/require";
import { canEditRecords } from "@/lib/trading/permissions";
import {
  parsePartyReturnContext,
  partyBackLink,
  partyTimelineHref,
} from "@/lib/trading/partyReturnNav";
import { PARTY_ROLE_LABELS } from "@/lib/trading/statusLabels";

const TIMELINE_PREVIEW = 5;

export default async function PartyDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ from?: string; fromId?: string }>;
}) {
  const ctx = await requireTradingContext();
  const { id } = await params;
  const sp = await searchParams;
  const returnCtx = parsePartyReturnContext(sp);
  const back = partyBackLink(returnCtx);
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
      <Link href={back.href} className="party-back">
        {back.label}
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
          href={partyTimelineHref(party.id, { returnCtx })}
          totalCount={timelineTotal}
          previewCount={TIMELINE_PREVIEW}
        />
        <PartyTimeline entries={party.timelineEntries} />
      </section>
    </ShellPage>
  );
}
