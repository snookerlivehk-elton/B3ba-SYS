import { ShellPage } from "@/components/ShellPage";

export default function SuppliesPage() {
  return (
    <ShellPage
      title="货源"
      description="列表 / 详情 / 仓位工作台壳。他人视图经 visibility 投影；不完整货源仅徽章提示。"
    >
      <p style={{ margin: 0 }}>路由：/supplies · /supplies/[id] · /supplies/[id]/slots/[slotId]</p>
    </ShellPage>
  );
}
