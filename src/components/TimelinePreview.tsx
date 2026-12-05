import Link from "next/link";

export function TimelinePreviewHeader({
  href,
  totalCount,
  previewCount,
}: {
  href: string;
  totalCount: number;
  previewCount: number;
}) {
  return (
    <div className="timeline-preview__head">
      <p className="muted timeline-preview__meta">
        最近 {Math.min(previewCount, totalCount)} 条
        {totalCount > previewCount ? `（共 ${totalCount}）` : ""}
      </p>
      <Link href={href} className="btn-secondary btn-secondary--compact">
        查看全部更新日志
      </Link>
    </div>
  );
}
