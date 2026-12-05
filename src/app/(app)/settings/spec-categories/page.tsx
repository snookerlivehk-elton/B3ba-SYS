import Link from "next/link";
import { ShellPage } from "@/components/ShellPage";
import { requireSettingsContext } from "@/lib/auth/require";
import { prisma } from "@/lib/db";

export default async function SettingsSpecCategoriesPage() {
  await requireSettingsContext();

  const specCategoryCount = await prisma.specCategory.count();

  return (
    <ShellPage
      title="规格分类"
      description="仅 SYS_ADMIN：SpecCategory schema stub。属性字典编辑后续迭代。"
    >
      <Link href="/settings" className="party-back">
        ← 返回设定
      </Link>

      <p className="muted">目前 {specCategoryCount} 笔分类。</p>
    </ShellPage>
  );
}
