import Link from "next/link";
import { redirect } from "next/navigation";
import { ShellPage } from "@/components/ShellPage";
import { CustomerCreateForm } from "@/components/customers/CustomerCreateForm";
import { prisma } from "@/lib/db";
import { requireTradingContext } from "@/lib/auth/require";
import { canEditRecords } from "@/lib/trading/permissions";

export default async function NewCustomerPage() {
  const ctx = await requireTradingContext();
  if (!canEditRecords(ctx)) {
    redirect("/customers");
  }

  const parties = await prisma.party.findMany({
    orderBy: [{ name: "asc" }],
    select: {
      id: true,
      name: true,
      role: true,
      contactName: true,
    },
  });

  return (
    <ShellPage
      title="建立客源"
      description="必选 Party；选状态与模版备注。无 §5.2b：C1 标题硬挡，其余缺项标不完整。"
    >
      <Link href="/customers" className="party-back">
        ← 返回客源
      </Link>
      {parties.length === 0 ? (
        <p className="muted">
          尚无 Party。请先到{" "}
          <Link href="/parties/new">供货商·中介人</Link> 建立联络人。
        </p>
      ) : (
        <CustomerCreateForm parties={parties} />
      )}
    </ShellPage>
  );
}
