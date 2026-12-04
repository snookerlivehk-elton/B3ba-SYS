import Link from "next/link";
import { notFound } from "next/navigation";
import { ShellPage } from "@/components/ShellPage";
import { IncompleteBadge } from "@/components/supplies/IncompleteBadge";
import { SupplyEditForm } from "@/components/supplies/SupplyEditForm";
import { SupplyNoteForm } from "@/components/supplies/SupplyNoteForm";
import { SupplyTimeline } from "@/components/supplies/SupplyTimeline";
import { ContractAttachmentsPanel } from "@/components/contracts/ContractAttachmentsPanel";
import { ContractTextPanel } from "@/components/contracts/ContractTextPanel";
import { SpecExtractPanel } from "@/components/specs/SpecExtractPanel";
import { prisma } from "@/lib/db";
import { requireTradingContext } from "@/lib/auth/require";
import { canEditRecords } from "@/lib/trading/permissions";
import { resolveObjectDownloadUrl } from "@/lib/oss";
import { parseSpecBomRows } from "@/lib/trading/specBom";
import { SUPPLY_STATUS_LABELS } from "@/lib/trading/statusLabels";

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
      party: { select: { id: true, name: true, role: true } },
      createdBy: { select: { name: true, email: true } },
      packages: { orderBy: { sortOrder: "asc" } },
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

  if (!offer) notFound();

  const parties = await prisma.party.findMany({
    orderBy: [{ name: "asc" }],
    select: {
      id: true,
      name: true,
      role: true,
      contactName: true,
    },
  });

  const creator = offer.createdBy.name?.trim() || offer.createdBy.email;
  const headline =
    offer.title?.trim() ||
    [offer.brand, offer.model].filter(Boolean).join(" ") ||
    "货源详情";
  const primaryPackage = offer.packages[0];

  const attachmentRows = await Promise.all(
    offer.attachments.map(async (a) => ({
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

  const textRows = offer.contractTexts.map((t) => ({
    id: t.id,
    role: t.role,
    status: t.status as "DRAFT" | "CONFIRMED" | "SUPERSEDED",
    bodyText: t.bodyText,
    ocrRaw: t.ocrRaw,
    aiProofreadMeta: t.aiProofreadMeta,
    confirmedAt: t.confirmedAt?.toISOString() ?? null,
    updatedAt: t.updatedAt.toISOString(),
  }));

  const specTextRows = offer.attachmentTexts.map((t) => ({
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
      description={`${SUPPLY_STATUS_LABELS[offer.status]} · ${offer.party.name} · 发起人 ${creator}`}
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
          parties={parties}
          canEdit={canEdit}
          packageDefaults={
            primaryPackage
              ? {
                  moq: primaryPackage.moq,
                  unitPriceAmount: primaryPackage.unitPriceAmount,
                  currency: primaryPackage.currency,
                  label: primaryPackage.label,
                }
              : undefined
          }
        />
      </section>

      <section className="party-section">
        <h2 className="party-section__title">附件</h2>
        <ContractAttachmentsPanel
          subjectType="SUPPLY_OFFER"
          subjectId={offer.id}
          canEdit={canEdit}
          attachments={attachmentRows}
        />
      </section>

      <section className="party-section">
        <h2 className="party-section__title">合约原文／签回</h2>
        <ContractTextPanel
          subjectType="SUPPLY_OFFER"
          subjectId={offer.id}
          canEdit={canEdit}
          attachments={attachmentRows}
          texts={textRows}
        />
      </section>

      <section className="party-section">
        <h2 className="party-section__title">规格／BOM 提取</h2>
        <SpecExtractPanel
          subjectType="SUPPLY_OFFER"
          subjectId={offer.id}
          canEdit={canEdit}
          attachments={attachmentRows}
          texts={specTextRows}
        />
      </section>

      <section className="party-section">
        <h2 className="party-section__title">更新日志</h2>
        <SupplyTimeline entries={offer.timelineEntries} />
      </section>

      <section className="party-section">
        <h2 className="party-section__title">写日志</h2>
        <SupplyNoteForm supplyOfferId={offer.id} canEdit={canEdit} />
      </section>
    </ShellPage>
  );
}
