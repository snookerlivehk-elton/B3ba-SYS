import Link from "next/link";
import { notFound } from "next/navigation";
import { ShellPage } from "@/components/ShellPage";
import { AttachmentSummary } from "@/components/AttachmentSummary";
import { TimelinePreviewHeader } from "@/components/TimelinePreview";
import { ActiveDealsSummary } from "@/components/deals/ActiveDealsSummary";
import { RecommendedMatches } from "@/components/matches/RecommendedMatches";
import { IncompleteBadge } from "@/components/supplies/IncompleteBadge";
import { SupplyEditForm } from "@/components/supplies/SupplyEditForm";
import { SupplyTimeline } from "@/components/supplies/SupplyTimeline";
import { prisma } from "@/lib/db";
import { requireTradingContext } from "@/lib/auth/require";
import {
  customerDisplayLabel,
  supplyDisplayLabel,
} from "@/lib/trading/dealLabels";
import { recommendCustomersForSupply } from "@/lib/trading/matchRecommendations";
import { canEditRecords } from "@/lib/trading/permissions";
import { loadFieldLexicon } from "@/lib/trading/loadFieldLexicon";
import {
  PARTY_PICKER_SELECT,
  partyPickerWhere,
} from "@/lib/trading/partyDisabled";
import { SUPPLY_STATUS_LABELS } from "@/lib/trading/statusLabels";

const TIMELINE_PREVIEW = 5;

export default async function SupplyDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await requireTradingContext();
  const { id } = await params;
  const canEdit = canEditRecords(ctx);

  const offer = await prisma.supplyOffer.findUnique({
    where: { id },
    include: {
      party: { select: { id: true, name: true } },
      createdBy: { select: { name: true, email: true } },
      packages: { orderBy: { sortOrder: "asc" } },
      timelineEntries: {
        where: { voided: false },
        orderBy: { createdAt: "desc" },
        take: TIMELINE_PREVIEW,
        include: {
          actor: { select: { name: true, email: true } },
        },
      },
      attachments: {
        where: { deletedAt: null },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          kind: true,
          displayTitle: true,
          fileName: true,
        },
      },
      deals: {
        where: { status: "CONTINUE" },
        orderBy: { updatedAt: "desc" },
        include: {
          participants: {
            include: {
              customerLead: {
                select: { id: true, title: true, companyName: true },
              },
            },
            orderBy: { createdAt: "asc" },
          },
        },
      },
      _count: {
        select: {
          timelineEntries: { where: { voided: false } },
        },
      },
    },
  });

  if (!offer) notFound();

  const [parties, lexicon, currencyRows, matchRecs] = await Promise.all([
    prisma.party.findMany({
      where: partyPickerWhere({ includePartyId: offer.partyId }),
      orderBy: [{ name: "asc" }],
      select: PARTY_PICKER_SELECT,
    }),
    loadFieldLexicon(),
    prisma.currencyDict.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { code: "asc" }],
      select: { code: true },
    }),
    recommendCustomersForSupply({ supply: offer }),
  ]);

  const currencies =
    currencyRows.length > 0
      ? currencyRows.map((c) => c.code)
      : ["CNY", "HKD", "USD", "USDT"];

  const creator = offer.createdBy.name?.trim() || offer.createdBy.email;
  const headline =
    offer.title?.trim() ||
    [offer.brand, offer.model].filter(Boolean).join(" ") ||
    "货源详情";
  const timelineTotal = offer._count.timelineEntries;

  return (
    <ShellPage
      title={headline}
      description={`${offer.recordCode} · ${SUPPLY_STATUS_LABELS[offer.status]} · ${offer.party.name} · 发起人 ${creator}`}
    >
      <Link href="/supplies" className="party-back">
        ← 返回货源
      </Link>

      {offer.isIncomplete ? (
        <IncompleteBadge
          creatorDisplayName={creator}
          missingFields={offer.missingFields}
        />
      ) : null}

      <section className="party-section">
        <h2 className="party-section__title">基本资料</h2>
        <SupplyEditForm
          key={offer.updatedAt.toISOString()}
          offer={offer}
          party={offer.party}
          parties={parties}
          canEdit={canEdit}
          lexicon={lexicon}
          currencies={currencies}
        />
      </section>

      <section className="party-section">
        <h2 className="party-section__title">进行中洽谈</h2>
        <ActiveDealsSummary
          canEdit={canEdit}
          emphasize="customer"
          newHref={`/deals/new?supplyId=${offer.id}`}
          deals={offer.deals.map((deal) => ({
            id: deal.id,
            status: deal.status,
            supplyLabel: supplyDisplayLabel(offer),
            customerLabels: deal.participants.map((p) =>
              customerDisplayLabel(p.customerLead),
            ),
            updatedAt: deal.updatedAt,
          }))}
        />
      </section>

      <section className="party-section">
        <h2 className="party-section__title">推荐匹配</h2>
        <RecommendedMatches
          items={matchRecs}
          canEdit={canEdit}
          counterpartNoun="客源"
        />
      </section>

      <section className="party-section">
        <h2 className="party-section__title">附件</h2>
        <AttachmentSummary
          href={`/supplies/${offer.id}/attachments`}
          attachments={offer.attachments}
        />
      </section>

      <section className="party-section">
        <h2 className="party-section__title">更新日志</h2>
        <TimelinePreviewHeader
          href={`/supplies/${offer.id}/timeline`}
          totalCount={timelineTotal}
          previewCount={TIMELINE_PREVIEW}
        />
        <SupplyTimeline entries={offer.timelineEntries} />
      </section>
    </ShellPage>
  );
}
