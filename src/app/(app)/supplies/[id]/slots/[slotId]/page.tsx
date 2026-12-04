import { ShellPage } from "@/components/ShellPage";

export default async function ContractSlotDeskPage({
  params,
}: {
  params: Promise<{ id: string; slotId: string }>;
}) {
  const { id, slotId } = await params;
  return (
    <ShellPage
      title="合约仓位工作台"
      description={`隔离键 supplyOfferId=${id} + slotId=${slotId}`}
    >
      <p style={{ margin: 0 }}>
        出约 / 回签核对必须绑定本货源仓位；禁止跨货源混条款。Phase 0 仅路由壳。
      </p>
    </ShellPage>
  );
}
