import { ShellPage } from "@/components/ShellPage";
import { ContractDualComparePanel } from "@/components/contracts/ContractDualComparePanel";
import { requireTradingContext } from "@/lib/auth/require";
import { canEditRecords } from "@/lib/trading/permissions";

export default async function FileComparePage() {
  const ctx = await requireTradingContext();
  const canEdit = canEditRecords(ctx);

  return (
    <ShellPage
      title="文件比對"
      description="上传原文与签回（或贴上文字）→ 一键 OCR／抽取 → 严重度标注报告。独立工具页，不绑定货／客纪录。"
    >
      <ContractDualComparePanel canEdit={canEdit} />
    </ShellPage>
  );
}
