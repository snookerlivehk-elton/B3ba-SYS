import Link from "next/link";
import { ShellPage } from "@/components/ShellPage";
import { CurrencyAddForm } from "@/components/settings/CurrencyAddForm";
import { requireSettingsContext } from "@/lib/auth/require";
import { prisma } from "@/lib/db";
import { DEFAULT_CURRENCY_CODE } from "@/lib/trading/settingsCurrency";

export default async function SettingsCurrenciesPage() {
  await requireSettingsContext();

  const currencies = await prisma.currencyDict.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { code: "asc" }],
  });

  return (
    <ShellPage
      title="币种"
      description={`仅 SYS_ADMIN：默认 ${DEFAULT_CURRENCY_CODE}。可新增代码（如 HKD／USD／USDT）。`}
    >
      <Link href="/settings" className="party-back">
        ← 返回设定
      </Link>

      <ul className="settings-dict-list">
        {currencies.map((c) => (
          <li key={c.id} className="settings-dict-item">
            <strong>{c.code}</strong>
            <span>
              {c.labelZh}
              {c.labelEn ? ` · ${c.labelEn}` : ""}
              {c.code === DEFAULT_CURRENCY_CODE ? " · 默认" : ""}
            </span>
          </li>
        ))}
      </ul>
      <CurrencyAddForm />
    </ShellPage>
  );
}
