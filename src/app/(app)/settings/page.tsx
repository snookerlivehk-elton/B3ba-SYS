import { ShellPage } from "@/components/ShellPage";
import { requireSettingsContext } from "@/lib/auth/require";
import { prisma } from "@/lib/db";

export default async function SettingsPage() {
  await requireSettingsContext();
  const [userCount, editableCount, currencyCount, partyCount] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { canEdit: true } }),
    prisma.currencyDict.count({ where: { isActive: true } }),
    prisma.party.count(),
  ]);

  const openRouterConfigured = Boolean(process.env.OPENROUTER_API_KEY);
  const ossConfigured = Boolean(
    process.env.OSS_ACCESS_KEY_ID && process.env.OSS_BUCKET,
  );

  return (
    <ShellPage
      title="设定"
      description="使用者、canEdit、字典／币种 — Phase 0 只读摘要壳（仅 SYS_ADMIN）。"
    >
      <ul style={{ margin: 0, paddingLeft: "1.1rem", lineHeight: 1.7 }}>
        <li>
          使用者：{userCount}（可编辑 {editableCount}）
        </li>
        <li>Party：{partyCount}</li>
        <li>币种字典：{currencyCount}（默认 CNY；Admin 可新增）</li>
        <li>OpenRouter key：{openRouterConfigured ? "已配置" : "未配置（AI 降级）"}</li>
        <li>阿里云 OSS：{ossConfigured ? "已配置" : "未配置（使用 stub）"}</li>
      </ul>
    </ShellPage>
  );
}
