import Link from "next/link";
import { ShellPage } from "@/components/ShellPage";
import { DocTemplateEditForm } from "@/components/documents/DocTemplateEditForm";
import { requireTradingContext } from "@/lib/auth/require";
import { canEditRecords } from "@/lib/trading/permissions";
import { ensureDefaultDocTemplates } from "@/lib/trading/ensureDocTemplates";
import { prisma } from "@/lib/db";

export default async function SettingsDocumentTemplatesPage() {
  const ctx = await requireTradingContext();
  await ensureDefaultDocTemplates();

  const templates = await prisma.docTemplate.findMany({
    orderBy: [{ sortOrder: "asc" }, { nameZh: "asc" }],
  });

  const canEdit = canEditRecords(ctx);

  return (
    <ShellPage
      title="文件／范本"
      description="编辑文件生成种类与说明；生成流程仍在「文件生成」页使用这些范本。"
    >
      <Link href="/settings" className="party-back">
        ← 返回设定
      </Link>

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
