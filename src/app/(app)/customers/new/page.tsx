import Link from "next/link";
import { redirect } from "next/navigation";
import { ShellPage } from "@/components/ShellPage";
import { CustomerCreateForm } from "@/components/customers/CustomerCreateForm";
import { prisma } from "@/lib/db";
import { requireTradingContext } from "@/lib/auth/require";
import { canEditRecords } from "@/lib/trading/permissions";
import { loadFieldLexicon } from "@/lib/trading/loadFieldLexicon";

export default async function NewCustomerPage() {
  const ctx = await requireTradingContext();
  if (!canEditRecords(ctx)) {
    redirect("/customers");
  }

  const [parties, lexicon, currencyRows] = await Promise.all([
    prisma.party.findMany({
      orderBy: [{ name: "asc" }],
      select: {
        id: true,
        recordCode: true,
        name: true,
        contactName: true,
        contactPhone: true,
        contactEmail: true,
      },
    }),
    loadFieldLexicon(),
    prisma.currencyDict.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { code: "asc" }],
      select: { code: true },
    }),
  ]);

  const currencies =
    currencyRows.length > 0
      ? currencyRows.map((c) => c.code)
      : ["CNY", "HKD", "USD", "USDT"];

  return (
    <ShellPage
      title="建立客源"
      description="必选 Party、套餐标签、交易地点；品牌／型号／内存 可从货源历史选或自填。"
    >
      <Link href="/customers" className="party-back">
        ← 返回客源
      </Link>
      {parties.length === 0 ? (
        <p className="muted">
          尚无 Party。请先到{" "}
          <Link href="/parties/new">联络人</Link> 建立一笔。
        </p>
      ) : (
        <CustomerCreateForm
          parties={parties}
          lexicon={lexicon}
          currencies={currencies}
        />
      )}
    </ShellPage>
  );
}
