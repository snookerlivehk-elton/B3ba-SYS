import { ShellPage } from "@/components/ShellPage";

export default async function SupplyDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <ShellPage title="货源详情" description={`Phase 0 壳 · supplyId=${id}`}>
      <p style={{ margin: 0 }}>
        全员可看完整资料（含公司／供应商名）。编辑需 canEdit。详情将展示时间序 update log。
      </p>
    </ShellPage>
  );
}
