import Link from "next/link";
import { ShellPage } from "@/components/ShellPage";
import { DocumentCreateForm } from "@/components/documents/DocumentCreateForm";
import { requireTradingContext } from "@/lib/auth/require";
import { canEditRecords } from "@/lib/trading/permissions";
import { prisma } from "@/lib/db";
import { DEFAULT_DOC_TEMPLATES } from "@/lib/trading/docTemplates";

async function ensureTemplates() {
  const count = await prisma.docTemplate.count();
  if (count > 0) return;
  await prisma.docTemplate.createMany({
    data: DEFAULT_DOC_TEMPLATES.map((t) => ({
      code: t.code,
      nameZh: t.nameZh,
      description: t.description,
      systemPrompt: t.systemPrompt,
      outlineHint: t.outlineHint,
      sortOrder: t.sortOrder,
      isActive: true,
    })),
  });
}

function formatWhen(date: Date): string {
  return new Intl.DateTimeFormat("zh-HK", {
    timeZone: "Asia/Hong_Kong",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

export default async function DocumentsPage() {
  const ctx = await requireTradingContext();
  await ensureTemplates();

  const [templates, drafts] = await Promise.all([
    prisma.docTemplate.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { nameZh: "asc" }],
      select: {
        id: true,
        nameZh: true,
        description: true,
        outlineHint: true,
      },
    }),
    prisma.docDraft.findMany({
      orderBy: { updatedAt: "desc" },
      take: 30,
      select: {
        id: true,
        title: true,
        status: true,
        updatedAt: true,
        template: { select: { nameZh: true } },
        createdBy: { select: { name: true, email: true } },
      },
    }),
  ]);

  const canEdit = canEditRecords(ctx);

  return (
    <ShellPage
      title="文件生成"
      description="选种类 → 可选关联货／客 → 说明／OCR → 初稿 → 多轮改稿 → 定稿／导出（文字模型槽）"
    >
      <div style={{ display: "flex", gap: "0.5rem", marginBottom: "0.85rem" }}>
        <Link href="/documents/templates" className="btn-secondary" style={{ textAlign: "center" }}>
          编辑范本
        </Link>
      </div>

      <h2 style={{ fontSize: "1.05rem", margin: "0 0 0.55rem" }}>新建</h2>
      <DocumentCreateForm templates={templates} canEdit={canEdit} />

      <h2 style={{ fontSize: "1.05rem", margin: "1.35rem 0 0.55rem" }}>最近草稿</h2>
      {drafts.length === 0 ? (
        <p className="muted">尚无草稿。</p>
      ) : (
        <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
          {drafts.map((d) => (
            <li
              key={d.id}
              style={{
                borderBottom: "1px solid #e2e8f0",
                padding: "0.65rem 0",
              }}
            >
              <Link
                href={`/documents/${d.id}`}
                style={{ textDecoration: "none", display: "block" }}
              >
                <strong>{d.title || d.template.nameZh}</strong>
                <div className="muted" style={{ fontSize: "0.85rem" }}>
                  {d.template.nameZh} ·{" "}
                  {d.status === "FINAL" ? "定稿" : "草稿"} ·{" "}
                  {formatWhen(d.updatedAt)} ·{" "}
                  {d.createdBy.name?.trim() || d.createdBy.email}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </ShellPage>
  );
}
