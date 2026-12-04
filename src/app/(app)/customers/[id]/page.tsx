import Link from "next/link";
import { notFound } from "next/navigation";
import { ShellPage } from "@/components/ShellPage";
import { IncompleteBadge } from "@/components/supplies/IncompleteBadge";
import { CustomerEditForm } from "@/components/customers/CustomerEditForm";
import { CustomerNoteForm } from "@/components/customers/CustomerNoteForm";
import { CustomerTimeline } from "@/components/customers/CustomerTimeline";
import { prisma } from "@/lib/db";
import { requireTradingContext } from "@/lib/auth/require";
import { canEditRecords } from "@/lib/trading/permissions";
import { CUSTOMER_STATUS_LABELS } from "@/lib/trading/statusLabels";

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
      party: { select: { id: true, name: true, role: true } },
      createdBy: { select: { name: true, email: true } },
      timelineEntries: {
        where: { voided: false },
        orderBy: { createdAt: "desc" },
        include: {
          actor: { select: { name: true, email: true } },
        },
      },
    },
  });

  if (!lead) notFound();

  const parties = await prisma.party.findMany({
    orderBy: [{ name: "asc" }],
    select: {
      id: true,
      name: true,
      role: true,
      contactName: true,
    },
  });

  const creator = lead.createdBy.name?.trim() || lead.createdBy.email;
  const headline = lead.title.trim() || lead.companyName || "客源详情";

  return (
    <ShellPage
      title={headline}
      description={`${CUSTOMER_STATUS_LABELS[lead.status]} · ${lead.party.name} · 发起人 ${creator}`}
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
          parties={parties}
          canEdit={canEdit}
        />
      </section>

      <section className="party-section">
        <h2 className="party-section__title">更新日志</h2>
        <CustomerTimeline entries={lead.timelineEntries} />
      </section>

      <section className="party-section">
        <h2 className="party-section__title">写日志</h2>
        <CustomerNoteForm customerLeadId={lead.id} canEdit={canEdit} />
      </section>
    </ShellPage>
  );
}
