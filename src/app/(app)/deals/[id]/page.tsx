import Link from "next/link";
import { notFound } from "next/navigation";
import { ShellPage } from "@/components/ShellPage";
import { DealNoteForm } from "@/components/deals/DealNoteForm";
import { DealStatusForm } from "@/components/deals/DealStatusForm";
import { DealTimeline } from "@/components/deals/DealTimeline";
import { prisma } from "@/lib/db";
import { requireTradingContext } from "@/lib/auth/require";
import { canEditRecords } from "@/lib/trading/permissions";
import {
  customerDisplayLabel,
  DEAL_STATUS_LABELS,
  formatDealHeader,
  supplyDisplayLabel,
} from "@/lib/trading/dealLabels";

export default async function DealDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await requireTradingContext();
  const { id } = await params;
  const canEdit = canEditRecords(ctx);

  const deal = await prisma.deal.findUnique({
    where: { id },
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
      createdBy: { select: { name: true, email: true } },
      updateLogs: {
        orderBy: { createdAt: "desc" },
        take: 50,
        include: {
          actor: { select: { name: true, email: true } },
        },
      },
    },
  });

  if (!deal) notFound();

  const supplyLabel = supplyDisplayLabel(deal.supplyOffer);
  const customerLabels = deal.participants.map((p) =>
    customerDisplayLabel(p.customerLead),
  );
  const header = formatDealHeader({ supplyLabel, customerLabels });
  const creator = deal.createdBy.name?.trim() || deal.createdBy.email;

  return (
    <ShellPage
      title={header}
      description={`${DEAL_STATUS_LABELS[deal.status]} · 发起人 ${creator}`}
    >
      <div className="deal-back-row">
        <Link href={`/supplies/${deal.supplyOfferId}`} className="party-back">
          ← 货源
        </Link>
        {deal.participants[0] ? (
          <Link
            href={`/customers/${deal.participants[0].customerLeadId}`}
            className="party-back"
          >
            ← 客源
          </Link>
        ) : null}
      </div>

      <section className="party-section">
        <h2 className="party-section__title">关联</h2>
        <ul className="deal-link-list">
          <li>
            <Link href={`/supplies/${deal.supplyOffer.id}`}>
              货 · {supplyLabel}
            </Link>
          </li>
          {deal.participants.map((p) => (
            <li key={p.id}>
              <Link href={`/customers/${p.customerLead.id}`}>
                客 · {customerDisplayLabel(p.customerLead)}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="party-section timeline-compose-sticky">
        <h2 className="party-section__title">写日志</h2>
        <DealNoteForm dealId={deal.id} canEdit={canEdit} />
      </section>

      <section className="party-section">
        <h2 className="party-section__title">洽谈时间轴</h2>
        <DealTimeline entries={deal.updateLogs} />
      </section>

      <section className="party-section deal-status-footer">
        <DealStatusForm
          dealId={deal.id}
          status={deal.status}
          canEdit={canEdit}
        />
      </section>
    </ShellPage>
  );
}
