import { ShellPage } from "@/components/ShellPage";

export default async function CustomerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <ShellPage title="客源详情" description={`Phase 0 壳 · customerLeadId=${id}`}>
      <p style={{ margin: 0 }}>公开可看；canEdit 可编；变更入 update log。</p>
    </ShellPage>
  );
}
