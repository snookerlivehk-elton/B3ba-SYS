import Link from "next/link";
import { notFound } from "next/navigation";
import { ShellPage } from "@/components/ShellPage";
import { DocumentDraftEditor } from "@/components/documents/DocumentDraftEditor";
import { requireTradingContext } from "@/lib/auth/require";
import { canEditRecords } from "@/lib/trading/permissions";
import { prisma } from "@/lib/db";

function formatWhen(date: Date): string {
  return new Intl.DateTimeFormat("zh-HK", {
    timeZone: "Asia/Hong_Kong",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

export default async function DocumentDraftPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const ctx = await requireTradingContext();
  const { id } = await params;

  const draft = await prisma.docDraft.findUnique({
    where: { id },
    include: {
      template: { select: { nameZh: true, description: true } },
      createdBy: { select: { name: true, email: true } },
      supplyOffer: {
        select: { id: true, title: true, brand: true, model: true },
      },
      customerLead: {
        select: { id: true, title: true, companyName: true },
      },
      versions: {
        orderBy: { revision: "desc" },
        select: {
          id: true,
          revision: true,
          kind: true,
          instruction: true,
          createdAt: true,
        },
      },
    },
  });
  if (!draft) notFound();

  const supplyLabel =
    draft.supplyOffer?.title?.trim() ||
    [draft.supplyOffer?.brand, draft.supplyOffer?.model]
      .filter(Boolean)
      .join(" ") ||
    null;
  const customerLabel =
    draft.customerLead?.title?.trim() ||
    draft.customerLead?.companyName?.trim() ||
    null;

  return (
    <ShellPage
      title={draft.title || draft.template.nameZh}
      description={`${draft.template.nameZh} · ${draft.status === "FINAL" ? "定稿" : "草稿"} · ${draft.createdBy.name?.trim() || draft.createdBy.email}`}
    >
      <p style={{ margin: "0 0 0.75rem" }}>
        <Link href="/documents">← 文件生成</Link>
      </p>

      {draft.supplyOffer || draft.customerLead ? (
        <p className="muted" style={{ margin: "0 0 0.75rem", fontSize: "0.9rem" }}>
          {draft.supplyOffer ? (
            <>
              货源：
              <Link href={`/supplies/${draft.supplyOffer.id}`}>
                {supplyLabel || "货源"}
              </Link>
            </>
          ) : null}
          {draft.supplyOffer && draft.customerLead ? " · " : null}
          {draft.customerLead ? (
            <>
              客源：
              <Link href={`/customers/${draft.customerLead.id}`}>
                {customerLabel || "客源"}
              </Link>
            </>
          ) : null}
        </p>
      ) : null}

      {draft.briefText.trim() ? (
        <details style={{ marginBottom: "0.85rem" }}>
          <summary className="muted">原始说明</summary>
          <pre
            style={{
              whiteSpace: "pre-wrap",
              fontSize: "0.85rem",
              margin: "0.4rem 0 0",
            }}
          >
            {draft.briefText}
          </pre>
        </details>
      ) : null}

      {draft.linkedSnapshot?.trim() ? (
        <details style={{ marginBottom: "0.85rem" }}>
          <summary className="muted">注入字段快照</summary>
          <pre
            style={{
              whiteSpace: "pre-wrap",
              fontSize: "0.85rem",
              margin: "0.4rem 0 0",
            }}
          >
            {draft.linkedSnapshot}
          </pre>
        </details>
      ) : null}

      <DocumentDraftEditor
        draftId={draft.id}
        initialBody={
          draft.status === "FINAL"
            ? draft.finalBodyText || draft.bodyText
            : draft.bodyText
        }
        status={draft.status}
        canEdit={canEditRecords(ctx)}
        pdfUrl={draft.pdfFileUrl}
        pdfFileName={draft.pdfFileName}
        docxUrl={draft.docxFileUrl}
        docxFileName={draft.docxFileName}
        versions={draft.versions.map((v) => ({
          id: v.id,
          revision: v.revision,
          kind: v.kind,
          instruction: v.instruction,
          createdAt: formatWhen(v.createdAt),
        }))}
      />
    </ShellPage>
  );
}
