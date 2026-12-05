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

  const participant = deal.participants[0] ?? null;
  const supplyLabel = supplyDisplayLabel(deal.supplyOffer);
  const customerLabel = participant
    ? customerDisplayLabel(participant.customerLead)
    : "（无客源）";
  const header = formatDealHeader({
    supplyLabel,
    customerLabels: [customerLabel],
  });
  const creator = deal.createdBy.name?.trim() || deal.createdBy.email;

  // Sibling deal lines on the same supply = hub cards
  const siblingDeals = await prisma.deal.findMany({
    where: {
      supplyOfferId: deal.supplyOfferId,
      status: "CONTINUE",
      id: { not: deal.id },
    },
    orderBy: { updatedAt: "desc" },
    take: 12,
    include: {
      participants: {
        include: {
          customerLead: {
            select: { id: true, title: true, companyName: true },
          },
        },
        take: 1,
      },
    },
  });

  return (
    <ShellPage
      title={header}
      description={`${DEAL_STATUS_LABELS[deal.status]} · 发起人 ${creator}`}
    >
      <div className="deal-back-row">
        <Link href={`/supplies/${deal.supplyOfferId}`} className="party-back">
          ← 货源
        </Link>
        {participant ? (
          <Link
            href={`/customers/${participant.customerLeadId}`}
            className="party-back"
          >
            ← 客源
          </Link>
        ) : null}
      </div>

      <section className="party-section">
        <h2 className="party-section__title">本条客源线</h2>
        <ul className="deal-link-list">
          <li>
            <Link href={`/supplies/${deal.supplyOffer.id}`}>
              货 · {supplyLabel}
            </Link>
          </li>
          {participant ? (
            <li className="deal-customer-card deal-customer-card--active">
              <Link href={`/customers/${participant.customerLead.id}`}>
                客 · {customerLabel}
              </Link>
              <span className="deal-customer-card__status">
                {DEAL_STATUS_LABELS[deal.status]}
              </span>
            </li>
          ) : (
            <li className="muted">缺少客源参与者</li>
          )}
        </ul>
        <p className="muted" style={{ fontSize: "0.85rem", marginTop: "0.55rem" }}>
          写日志／改状态只作用于本客源线；勾选同步时仅镜像到关联货＋该客。
        </p>
      </section>

      {siblingDeals.length > 0 ? (
        <section className="party-section">
          <h2 className="party-section__title">同货其他进行中客源线</h2>
          <ul className="party-list">
            {siblingDeals.map((sib) => {
              const sibCustomer = sib.participants[0]?.customerLead;
              const sibLabel = sibCustomer
                ? customerDisplayLabel(sibCustomer)
                : "（无客源）";
              return (
                <li key={sib.id} className="deal-summary__item">
                  <Link href={`/deals/${sib.id}`} className="deal-summary__link">
                    <span className="deal-summary__title">客 · {sibLabel}</span>
                    <span className="deal-summary__meta">
                      {DEAL_STATUS_LABELS[sib.status]}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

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
