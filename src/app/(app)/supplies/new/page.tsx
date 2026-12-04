import Link from "next/link";
import { redirect } from "next/navigation";
import { ShellPage } from "@/components/ShellPage";
import { SupplyCreateForm } from "@/components/supplies/SupplyCreateForm";
import { prisma } from "@/lib/db";
import { requireTradingContext } from "@/lib/auth/require";
import { canEditRecords } from "@/lib/trading/permissions";

export default async function NewSupplyPage() {
  const ctx = await requireTradingContext();
  if (!canEditRecords(ctx)) {
    redirect("/supplies");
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
      title="建立货源"
      description="必选 Party；选状态与模版备注；Save Gate G1–G3 硬挡。AI 辅助为可选壳。"
    >
      <Link href="/supplies" className="party-back">
        ← 返回货源
      </Link>
      {parties.length === 0 ? (
        <p className="muted">
          尚无 Party。请先到{" "}
          <Link href="/parties/new">供货商·中介人</Link> 建立联络人。
        </p>
      ) : (
        <SupplyCreateForm parties={parties} />
      )}
    </ShellPage>
  );
}
