import Link from "next/link";
import { notFound } from "next/navigation";
import { ShellPage } from "@/components/ShellPage";
import { PartyEditForm } from "@/components/parties/PartyEditForm";
import { PartyNoteForm } from "@/components/parties/PartyNoteForm";
import { PartyTimeline } from "@/components/parties/PartyTimeline";
import { prisma } from "@/lib/db";
import { requireTradingContext } from "@/lib/auth/require";
import { canEditRecords } from "@/lib/trading/permissions";
import { PARTY_ROLE_LABELS } from "@/lib/trading/statusLabels";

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
        include: {
          actor: { select: { name: true, email: true } },
        },
      },
    },
  });

  if (!party) notFound();

  const creator = party.createdBy.name?.trim() || party.createdBy.email;

  return (
    <ShellPage
      title={party.name}
      description={`${PARTY_ROLE_LABELS[party.role]} · 建立者 ${creator}`}
    >
      <p style={{ margin: "0 0 1rem" }}>
        <Link href="/parties" style={{ color: "#2b3445" }}>
          ← 返回名单
        </Link>
      </p>

      <section style={{ marginBottom: "1.5rem" }}>
        <h2 style={{ fontSize: "1.1rem", margin: "0 0 0.75rem" }}>基本资料</h2>
        <PartyEditForm
          key={party.updatedAt.toISOString()}
          party={party}
          canEdit={canEdit}
        />
      </section>

      <section style={{ marginBottom: "1.5rem" }}>
        <h2 style={{ fontSize: "1.1rem", margin: "0 0 0.75rem" }}>更新日志</h2>
        <PartyTimeline entries={party.timelineEntries} />
      </section>

      <section>
        <h2 style={{ fontSize: "1.1rem", margin: "0 0 0.75rem" }}>写日志</h2>
        <PartyNoteForm partyId={party.id} canEdit={canEdit} />
      </section>
    </ShellPage>
  );
}
