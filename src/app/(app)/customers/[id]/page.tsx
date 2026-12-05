import Link from "next/link";
import { notFound } from "next/navigation";
import { ShellPage } from "@/components/ShellPage";
import { AttachmentSummary } from "@/components/AttachmentSummary";
import { TimelinePreviewHeader } from "@/components/TimelinePreview";
import { ActiveDealsSummary } from "@/components/deals/ActiveDealsSummary";
import { RecommendedMatches } from "@/components/matches/RecommendedMatches";
import { IncompleteBadge } from "@/components/supplies/IncompleteBadge";
import { CustomerEditForm } from "@/components/customers/CustomerEditForm";
import { CustomerTimeline } from "@/components/customers/CustomerTimeline";
import { prisma } from "@/lib/db";
import { requireTradingContext } from "@/lib/auth/require";
import {
  customerDisplayLabel,
  supplyDisplayLabel,
} from "@/lib/trading/dealLabels";
import { recommendSuppliesForCustomer } from "@/lib/trading/matchRecommendations";
import { canEditRecords } from "@/lib/trading/permissions";
import { loadFieldLexicon } from "@/lib/trading/loadFieldLexicon";
import {
  PARTY_PICKER_SELECT,
  partyPickerWhere,
} from "@/lib/trading/partyDisabled";
import { CUSTOMER_STATUS_LABELS } from "@/lib/trading/statusLabels";

const TIMELINE_PREVIEW = 5;

export default async function CustomerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await requireTradingContext();
  const { id } = await params;
  const canEdit = canEditRecords(ctx);

  const lead = await prisma.customerLead.findUnique({
    where: { id },
    include: {
      party: { select: { id: true, name: true } },
      createdBy: { select: { name: true, email: true } },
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
      dealParticipants: {
        where: { deal: { status: "CONTINUE" } },
        include: {
          deal: {
            include: {
              supplyOffer: {
                select: { id: true, title: true, brand: true, model: true },
              },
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
        },
        orderBy: { createdAt: "desc" },
      },
      _count: {
        select: {
          timelineEntries: { where: { voided: false } },
        },
      },
    },
  });

  if (!lead) notFound();

  const [parties, lexicon, currencyRows, matchRecs] = await Promise.all([
    prisma.party.findMany({
      where: partyPickerWhere({ includePartyId: lead.partyId }),
      orderBy: [{ name: "asc" }],
      select: PARTY_PICKER_SELECT,
    }),
    loadFieldLexicon(),
    prisma.currencyDict.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { code: "asc" }],
      select: { code: true },
    }),
    recommendSuppliesForCustomer({ customer: lead }),
  ]);

  const currencies =
    currencyRows.length > 0
      ? currencyRows.map((c) => c.code)
      : ["CNY", "HKD", "USD", "USDT"];

  const creator = lead.createdBy.name?.trim() || lead.createdBy.email;
  const headline =
    lead.title.trim() ||
    [lead.brand, lead.model].filter(Boolean).join(" ") ||
    lead.companyName ||
    "客源详情";
  const timelineTotal = lead._count.timelineEntries;

  return (
    <ShellPage
      title={headline}
      description={`${lead.recordCode} · ${CUSTOMER_STATUS_LABELS[lead.status]} · ${lead.party.name} · 发起人 ${creator}`}
    >
      <Link href="/customers" className="party-back">
        ← 返回客源
      </Link>

      {lead.isIncomplete ? (
        <IncompleteBadge
          creatorDisplayName={creator}
          missingFields={lead.missingFields}
        />
      ) : null}

      <section className="party-section">
        <h2 className="party-section__title">基本资料</h2>
        <CustomerEditForm
          key={lead.updatedAt.toISOString()}
          lead={lead}
          party={lead.party}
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
          emphasize="supply"
          newHref={`/deals/new?customerId=${lead.id}`}
          deals={lead.dealParticipants.map(({ deal }) => ({
            id: deal.id,
            status: deal.status,
            supplyLabel: supplyDisplayLabel(deal.supplyOffer),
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
          counterpartNoun="货源"
        />
      </section>

      <section className="party-section">
        <h2 className="party-section__title">附件</h2>
        <AttachmentSummary
          href={`/customers/${lead.id}/attachments`}
          attachments={lead.attachments}
        />
      </section>

      <section className="party-section">
        <h2 className="party-section__title">更新日志</h2>
        <TimelinePreviewHeader
          href={`/customers/${lead.id}/timeline`}
          totalCount={timelineTotal}
          previewCount={TIMELINE_PREVIEW}
        />
        <CustomerTimeline entries={lead.timelineEntries} />
      </section>
    </ShellPage>
  );
}
