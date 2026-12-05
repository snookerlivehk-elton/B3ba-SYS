import Link from "next/link";
import { ATTACHMENT_KIND_LABELS } from "@/lib/trading/attachments";
import { attachmentDisplayLabel } from "@/lib/trading/specBom";
import type { AttachmentKind } from "@prisma/client";

export type AttachmentSummaryItem = {
  id: string;
  kind: AttachmentKind;
  displayTitle: string | null;
  fileName: string;
};

export function AttachmentSummary({
  href,
  attachments,
  previewCount = 3,
}: {
  href: string;
  attachments: AttachmentSummaryItem[];
  previewCount?: number;
}) {
  const preview = attachments.slice(0, previewCount);

  return (
    <div className="attach-summary">
      <div className="attach-summary__head">
        <span className="attach-summary__count">
          {attachments.length} 个附件
        </span>
        <Link href={href} className="btn-secondary btn-secondary--compact">
          查看附件
        </Link>
      </div>
      {preview.length === 0 ? (
        <p className="muted">尚无附件</p>
      ) : (
        <ul className="attach-summary__list">
          {preview.map((a) => (
            <li key={a.id} className="attach-summary__item">
              <span className="attach-summary__name">
                {attachmentDisplayLabel({
                  displayTitle: a.displayTitle,
                  fileName: a.fileName,
                })}
              </span>
              <span className="attach-summary__kind">
                {ATTACHMENT_KIND_LABELS[a.kind]}
              </span>
            </li>
          ))}
        </ul>
      )}
      {attachments.length > previewCount ? (
        <p className="muted attach-summary__more">
          另有 {attachments.length - previewCount} 个…
        </p>
      ) : null}
    </div>
  );
}
