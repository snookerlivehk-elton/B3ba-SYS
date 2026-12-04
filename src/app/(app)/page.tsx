import { ShellPage } from "@/components/ShellPage";
import { requireTradingContext } from "@/lib/auth/require";
import { roleLabel } from "@/lib/trading/permissions";

export default async function HomePage() {
  const ctx = await requireTradingContext();
  return (
    <ShellPage
      title="工作台"
      description="最近匹配、我的货/客、待核对回签将在后续阶段接入。"
    >
      <ul style={{ margin: 0, paddingLeft: "1.1rem", lineHeight: 1.7 }}>
        <li>
          当前用户：{ctx.name || ctx.email}（{roleLabel(ctx.role)}）
        </li>
        <li>导航：货源 / 客源 / 匹配{ctx.isSysAdmin ? " / 管理" : ""}</li>
        <li>不提供 /contacts、/team 路由</li>
      </ul>
    </ShellPage>
  );
}
