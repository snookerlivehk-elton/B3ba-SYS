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
      description="选择角色：供货商或中介人，填写联络栏位。建立后写入更新日志。"
    >
      <p style={{ margin: "0 0 1rem" }}>
        <Link href="/parties" style={{ color: "#2b3445" }}>
          ← 返回名单
        </Link>
      </p>
      <PartyCreateForm />
    </ShellPage>
  );
}
