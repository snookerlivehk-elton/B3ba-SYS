import { ShellPage } from "@/components/ShellPage";
import { requireTradingContext } from "@/lib/auth/require";

export default async function ReportsPage() {
  await requireTradingContext();
  return (
    <ShellPage
      title="报表"
      description="汇总与导出后续迭代；本页为最小壳，确保主导航可进入。"
    >
      <p className="muted">尚无报表内容。后续将按业务需要补充汇总视图。</p>
    </ShellPage>
  );
}
