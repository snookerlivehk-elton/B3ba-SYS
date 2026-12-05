import Link from "next/link";
import { notFound } from "next/navigation";
import { ShellPage } from "@/components/ShellPage";
import { ContractAttachmentsPanel } from "@/components/contracts/ContractAttachmentsPanel";
import { ContractTextPanel } from "@/components/contracts/ContractTextPanel";
import { SpecExtractPanel } from "@/components/specs/SpecExtractPanel";
import { prisma } from "@/lib/db";
import { requireTradingContext } from "@/lib/auth/require";
import { canEditRecords } from "@/lib/trading/permissions";
import { parseSpecBomRows } from "@/lib/trading/specBom";

export default async function SupplyAttachmentsPage({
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

  const headline =
    offer.title?.trim() ||
    [offer.brand, offer.model].filter(Boolean).join(" ") ||
    "货源附件";

  const attachmentRows = offer.attachments.map((a) => ({
    id: a.id,
    kind: a.kind,
    displayTitle: a.displayTitle,
    fileName: a.fileName,
    mimeType: a.mimeType,
    sizeBytes: a.sizeBytes,
    fileUrl: a.fileUrl,
    createdAt: a.createdAt.toISOString(),
    uploadedByLabel: a.uploadedBy.name?.trim() || a.uploadedBy.email,
  }));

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
    pdfFileUrl: t.pdfFileUrl,
    pdfFileName: t.pdfFileName,
  }));

  return (
    <ShellPage title="附件" description={headline}>
      <Link href={`/supplies/${offer.id}`} className="party-back">
        ← 返回详情
      </Link>

      <section className="party-section">
        <h2 className="party-section__title">档案列表／上传</h2>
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
    </ShellPage>
  );
}
