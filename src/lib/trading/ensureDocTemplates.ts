import { prisma } from "@/lib/db";
import { DEFAULT_DOC_TEMPLATES } from "@/lib/trading/docTemplates";

/** Seed default AI document templates when the table is empty. */
export async function ensureDefaultDocTemplates(): Promise<void> {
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
