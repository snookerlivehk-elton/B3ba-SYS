import { ShellPage } from "@/components/ShellPage";
import { requireAdminContext } from "@/lib/auth/require";
import { prisma } from "@/lib/db";

export default async function AdminPage() {
  await requireAdminContext();
  const [userCount, currencyCount, termCount] = await Promise.all([
    prisma.user.count(),
    prisma.currencyDict.count({ where: { isActive: true } }),
    prisma.tradeTermDict.count({ where: { isActive: true } }),
  ]);

  const openRouterConfigured = Boolean(process.env.OPENROUTER_API_KEY);
  const ossConfigured = Boolean(
    process.env.OSS_ACCESS_KEY_ID && process.env.OSS_BUCKET,
  );

  return (
    <ShellPage
      title="系统管理"
      description="字典、使用者、AI 开关、重建匹配 — Phase 0 仅只读摘要壳。"
    >
      <ul style={{ margin: 0, paddingLeft: "1.1rem", lineHeight: 1.7 }}>
        <li>使用者：{userCount}</li>
        <li>币种字典：{currencyCount}（默认盘口币种 CNY；Admin 可新增）</li>
        <li>交易条件字典：{termCount}</li>
        <li>OpenRouter key：{openRouterConfigured ? "已配置" : "未配置（AI 降级）"}</li>
        <li>阿里云 OSS：{ossConfigured ? "已配置" : "未配置（使用 stub）"}</li>
      </ul>
    </ShellPage>
  );
}
