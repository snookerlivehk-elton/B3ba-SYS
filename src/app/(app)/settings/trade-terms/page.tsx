import Link from "next/link";
import { ShellPage } from "@/components/ShellPage";
import { TradeTermAddForm } from "@/components/settings/TradeTermAddForm";
import { TradeTermEditForm } from "@/components/settings/TradeTermEditForm";
import { requireSettingsContext } from "@/lib/auth/require";
import { prisma } from "@/lib/db";

export default async function SettingsTradeTermsPage() {
  await requireSettingsContext();

  const tradeTerms = await prisma.tradeTermDict.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { code: "asc" }],
  });

  return (
    <ShellPage
      title="贸易条款"
      description="仅 SYS_ADMIN：付款方式多选来源。默认 LC／SBLC／TT／COD／预付／共管／本票／USDT；可增删改。"
    >
      <Link href="/settings" className="party-back">
        ← 返回设定
      </Link>

      {tradeTerms.length === 0 ? (
        <p className="muted">尚无条款（请跑 seed 或下方加入）。</p>
      ) : (
        <ul className="settings-dict-list">
          {tradeTerms.map((t) => (
            <TradeTermEditForm key={t.id} term={t} />
          ))}
        </ul>
      )}
      <TradeTermAddForm />
    </ShellPage>
  );
}
