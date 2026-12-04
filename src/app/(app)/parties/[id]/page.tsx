import { ShellPage } from "@/components/ShellPage";

export default async function PartyDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <ShellPage title="Party 详情" description={`Phase 0 壳 · partyId=${id}`}>
      <p style={{ margin: 0 }}>所有变更记入 update log（who／what／when）。</p>
    </ShellPage>
  );
}
