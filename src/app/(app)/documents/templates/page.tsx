import Link from "next/link";
import { ShellPage } from "@/components/ShellPage";
import { DocTemplateEditForm } from "@/components/documents/DocTemplateEditForm";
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

export default async function DocTemplatesPage() {
  const ctx = await requireTradingContext();
  await ensureTemplates();

  const templates = await prisma.docTemplate.findMany({
    orderBy: [{ sortOrder: "asc" }, { nameZh: "asc" }],
  });

  const canEdit = canEditRecords(ctx);

  return (
    <ShellPage
      title="文件范本"
      description="可编辑种类与生成说明；文件生成复用设定页文字／Vision 模型槽"
    >
      <p style={{ margin: "0 0 0.75rem" }}>
        <Link href="/documents">← 文件生成</Link>
      </p>

      {!canEdit ? (
        <p className="muted">唯读帐号无法编辑范本。</p>
      ) : (
        <>
          <h2 style={{ fontSize: "1.05rem", margin: "0 0 0.55rem" }}>新增范本</h2>
          <DocTemplateEditForm />

          <h2 style={{ fontSize: "1.05rem", margin: "1.35rem 0 0.55rem" }}>
            现有范本
          </h2>
          <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
            {templates.map((t) => (
              <div
                key={t.id}
                style={{
                  borderTop: "1px solid #e2e8f0",
                  paddingTop: "0.85rem",
                }}
              >
                <DocTemplateEditForm
                  template={{
                    id: t.id,
                    code: t.code,
                    nameZh: t.nameZh,
                    description: t.description,
                    systemPrompt: t.systemPrompt,
                    outlineHint: t.outlineHint,
                    sortOrder: t.sortOrder,
                    isActive: t.isActive,
                  }}
                />
              </div>
            ))}
          </div>
        </>
      )}
    </ShellPage>
  );
}
