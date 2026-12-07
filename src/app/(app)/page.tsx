import { ShellPage } from "@/components/ShellPage";
import { requireTradingContext } from "@/lib/auth/require";
import { roleLabel } from "@/lib/trading/permissions";

export default async function HomePage() {
  const ctx = await requireTradingContext();
  return (
    <ShellPage
      title="工作台"
      description="货源／客源／联络人／搜索／待办／文件生成／文件比對／设定。匹配不在一级导航。"
    >
      <ul style={{ margin: 0, paddingLeft: "1.1rem", lineHeight: 1.7 }}>
        <li>
          当前用户：{ctx.name || ctx.email}（{roleLabel(ctx.role)}
          {ctx.canEdit ? "" : " · 唯读"}）
        </li>
        <li>默认公开协作：全员可看；编辑受 canEdit 约束</li>
        <li>建货／客必须绑定联络人（Party；不区分供货商／中介）</li>
        <li>搜索：关键词跨货／客／联络人／时间轴／附件／已确认 OCR 文字；可限洽谈</li>
        <li>待办：逾 7 天未更新的在售／热门货源、实客／一般客源，以及资料不完整项</li>
        <li>
          文件生成／文件比對均在主导航（「文件比對」在「设定」左侧）；双档一键 OCR
          并比对不挂在货／客附件页。
        </li>
      </ul>
    </ShellPage>
  );
}
