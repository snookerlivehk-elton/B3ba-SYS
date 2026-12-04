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
        完整详情仅 Owner / Admin；其他用户见非 PII 摘要，公司/供应商名完全遮罩。
      </p>
    </ShellPage>
  );
}
