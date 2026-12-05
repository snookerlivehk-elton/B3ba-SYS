import Link from "next/link";
import { redirect } from "next/navigation";
import { ShellPage } from "@/components/ShellPage";
import { PartyCreateForm } from "@/components/parties/PartyCreateForm";
import { requireTradingContext } from "@/lib/auth/require";
import { canEditRecords } from "@/lib/trading/permissions";

export default async function NewPartyPage() {
  const ctx = await requireTradingContext();
  if (!canEditRecords(ctx)) {
    redirect("/parties");
  }

  return (
    <ShellPage
      title="建立联络人"
      description="填写名称与联络栏位；备注可选。建立后写入更新日志。"
    >
      <Link href="/parties" className="party-back">
        ← 返回名单
      </Link>
      <PartyCreateForm />
    </ShellPage>
  );
}
