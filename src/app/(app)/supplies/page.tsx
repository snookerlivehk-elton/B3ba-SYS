import { ShellPage } from "@/components/ShellPage";

export default function SuppliesPage() {
  return (
    <ShellPage
      title="货源"
      description="状态：现行盘／热门盘／已售／封盘。必选 Party；模版备注 ≠ 时间轴日志；强制 update log。"
    >
      <p style={{ margin: 0 }}>
        Phase 0 壳：list／create／detail 后续 CRUD。Save Gate §5.2b 仍适用；不完整仅徽章 + 提醒
        creator。
      </p>
    </ShellPage>
  );
}
