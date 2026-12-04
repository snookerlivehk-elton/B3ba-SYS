import Link from "next/link";
import { notFound } from "next/navigation";
import { ShellPage } from "@/components/ShellPage";
import { IncompleteBadge } from "@/components/supplies/IncompleteBadge";
import { CustomerEditForm } from "@/components/customers/CustomerEditForm";
import { CustomerNoteForm } from "@/components/customers/CustomerNoteForm";
import { CustomerTimeline } from "@/components/customers/CustomerTimeline";
import { ContractAttachmentsPanel } from "@/components/contracts/ContractAttachmentsPanel";
import { ContractTextPanel } from "@/components/contracts/ContractTextPanel";
import { SpecExtractPanel } from "@/components/specs/SpecExtractPanel";
import { prisma } from "@/lib/db";
import { requireTradingContext } from "@/lib/auth/require";
import { canEditRecords } from "@/lib/trading/permissions";
import { resolveObjectDownloadUrl } from "@/lib/oss";
import { parseSpecBomRows } from "@/lib/trading/specBom";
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
      attachments: {
        where: { deletedAt: null },
        orderBy: { createdAt: "desc" },
        include: {
          uploadedBy: { select: { name: true, email: true } },
        },
      },
      contractTexts: {
        where: { status: { in: ["DRAFT", "CONFIRMED"] } },
        orderBy: { updatedAt: "desc" },
      },
      attachmentTexts: {
        where: { status: { in: ["DRAFT", "CONFIRMED"] } },
        orderBy: { updatedAt: "desc" },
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

  const attachmentRows = await Promise.all(
    lead.attachments.map(async (a) => ({
      id: a.id,
      kind: a.kind,
      displayTitle: a.displayTitle,
      fileName: a.fileName,
      mimeType: a.mimeType,
      sizeBytes: a.sizeBytes,
      fileUrl: await resolveObjectDownloadUrl({
        storageKey: a.storageKey,
        storedUrl: a.fileUrl,
      }),
      createdAt: a.createdAt.toISOString(),
      uploadedByLabel: a.uploadedBy.name?.trim() || a.uploadedBy.email,
    })),
  );

  const textRows = lead.contractTexts.map((t) => ({
    id: t.id,
    role: t.role,
    status: t.status as "DRAFT" | "CONFIRMED" | "SUPERSEDED",
    bodyText: t.bodyText,
    ocrRaw: t.ocrRaw,
    aiProofreadMeta: t.aiProofreadMeta,
    confirmedAt: t.confirmedAt?.toISOString() ?? null,
    updatedAt: t.updatedAt.toISOString(),
  }));

  const specTextRows = lead.attachmentTexts.map((t) => ({
    id: t.id,
    status: t.status as "DRAFT" | "CONFIRMED" | "SUPERSEDED",
    bodyText: t.bodyText,
    structuredRows: parseSpecBomRows(t.structuredRows),
    ocrRaw: t.ocrRaw,
    aiProofreadMeta: t.aiProofreadMeta,
    sourceAttachmentId: t.sourceAttachmentId,
    confirmedAt: t.confirmedAt?.toISOString() ?? null,
    updatedAt: t.updatedAt.toISOString(),
  }));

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
        <h2 className="party-section__title">附件</h2>
        <ContractAttachmentsPanel
          subjectType="CUSTOMER_LEAD"
          subjectId={lead.id}
          canEdit={canEdit}
          attachments={attachmentRows}
        />
      </section>

      <section className="party-section">
        <h2 className="party-section__title">合约原文／签回</h2>
        <ContractTextPanel
          subjectType="CUSTOMER_LEAD"
          subjectId={lead.id}
          canEdit={canEdit}
          attachments={attachmentRows}
          texts={textRows}
        />
      </section>

      <section className="party-section">
        <h2 className="party-section__title">规格／BOM 提取</h2>
        <SpecExtractPanel
          subjectType="CUSTOMER_LEAD"
          subjectId={lead.id}
          canEdit={canEdit}
          attachments={attachmentRows}
          texts={specTextRows}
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
