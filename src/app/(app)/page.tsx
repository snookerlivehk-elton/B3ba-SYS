import { ShellPage } from "@/components/ShellPage";
import { requireTradingContext } from "@/lib/auth/require";
import { roleLabel } from "@/lib/trading/permissions";

export default async function HomePage() {
  const ctx = await requireTradingContext();
  return (
    <ShellPage
      title="工作台"
      description="四页 IA：货源／客源／供货商·中介人／设定。匹配不在一级导航。"
    >
      <ul style={{ margin: 0, paddingLeft: "1.1rem", lineHeight: 1.7 }}>
        <li>
          当前用户：{ctx.name || ctx.email}（{roleLabel(ctx.role)}
          {ctx.canEdit ? "" : " · 唯读"}）
        </li>
        <li>默认公开协作：全员可看；编辑受 canEdit 约束</li>
        <li>建货／客必须绑定 Party（供货商或中介人）</li>
      </ul>
    </ShellPage>
  );
}
