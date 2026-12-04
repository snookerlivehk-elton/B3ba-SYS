"use client";

import { useActionState, useEffect, useRef } from "react";
import {
  deleteAttachmentAction,
  renameAttachmentAction,
  uploadAttachmentAction,
  type AttachmentActionState,
} from "@/app/actions/attachments";
import { ATTACHMENT_KIND_LABELS } from "@/lib/trading/attachments";
import { attachmentDisplayLabel } from "@/lib/trading/specBom";
import type { AttachmentKind } from "@prisma/client";

export type AttachmentRow = {
  id: string;
  kind: AttachmentKind;
  displayTitle: string | null;
  fileName: string;
  mimeType: string | null;
  sizeBytes: number;
  fileUrl: string;
  createdAt: string;
  uploadedByLabel: string;
};

const initial: AttachmentActionState = {};

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

export function ContractAttachmentsPanel({
  subjectType,
  subjectId,
  canEdit,
  attachments,
}: {
  subjectType: "SUPPLY_OFFER" | "CUSTOMER_LEAD";
  subjectId: string;
  canEdit: boolean;
  attachments: AttachmentRow[];
}) {
  const [upState, upAction, upPending] = useActionState(
    uploadAttachmentAction,
    initial,
  );
  const [delState, delAction, delPending] = useActionState(
    deleteAttachmentAction,
    initial,
  );
  const [renState, renAction, renPending] = useActionState(
    renameAttachmentAction,
    initial,
  );
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (upState.ok) formRef.current?.reset();
  }, [upState]);

  return (
    <div className="contract-panel">
      {attachments.length === 0 ? (
        <p className="muted">尚无附件</p>
      ) : (
        <ul className="contract-attach-list">
          {attachments.map((a) => {
            const label = attachmentDisplayLabel({
              displayTitle: a.displayTitle,
              fileName: a.fileName,
            });
            return (
              <li key={a.id} className="contract-attach-item">
                <div className="contract-attach-item__main">
                  <a
                    href={a.fileUrl}
                    className="contract-attach-item__name"
                    target="_blank"
                    rel="noreferrer"
                  >
                    {label}
                  </a>
                  <p className="contract-attach-item__meta">
                    {ATTACHMENT_KIND_LABELS[a.kind]}
                    {a.displayTitle?.trim() && a.displayTitle.trim() !== a.fileName
                      ? ` · 档案 ${a.fileName}`
                      : ""}{" "}
                    · {formatBytes(a.sizeBytes)} · {a.uploadedByLabel} ·{" "}
                    {new Date(a.createdAt).toLocaleString("zh-CN", {
                      timeZone: "Asia/Shanghai",
                    })}
                  </p>
                  {canEdit ? (
                    <form action={renAction} className="contract-rename">
                      <input type="hidden" name="attachmentId" value={a.id} />
                      <label className="field field--inline">
                        <span className="field__label">显示名</span>
                        <input
                          type="text"
                          name="displayTitle"
                          className="field__control"
                          defaultValue={a.displayTitle || ""}
                          placeholder="如 BOM、规格表"
                          maxLength={120}
                        />
                      </label>
                      <button
                        type="submit"
                        className="btn-secondary btn-secondary--compact"
                        disabled={renPending}
                      >
                        保存名称
                      </button>
                    </form>
                  ) : null}
                </div>
                {canEdit ? (
                  <form action={delAction}>
                    <input type="hidden" name="attachmentId" value={a.id} />
                    <button
                      type="submit"
                      className="btn-secondary btn-secondary--compact"
                      disabled={delPending}
                    >
                      删除
                    </button>
                  </form>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      {delState.error ? (
        <p className="form-msg--error">{delState.error}</p>
      ) : null}
      {delState.ok && delState.message ? (
        <p className="form-msg--ok">{delState.message}</p>
      ) : null}
      {renState.error ? (
        <p className="form-msg--error">{renState.error}</p>
      ) : null}
      {renState.ok && renState.message ? (
        <p className="form-msg--ok">{renState.message}</p>
      ) : null}

      {canEdit ? (
        <form ref={formRef} action={upAction} className="contract-upload">
          <input type="hidden" name="subjectType" value={subjectType} />
          <input type="hidden" name="subjectId" value={subjectId} />
          <label className="field">
            <span className="field__label">附件类型</span>
            <select name="kind" className="field__control" defaultValue="OTHER">
              <option value="ORIGINAL">原生合约（ORIGINAL）</option>
              <option value="SIGNED">签回合约（SIGNED）</option>
              <option value="SPEC">规格／BOM（SPEC）</option>
              <option value="OTHER">一般附件（OTHER）</option>
            </select>
          </label>
          <label className="field">
            <span className="field__label">显示名（可选，便于分类）</span>
            <input
              type="text"
              name="displayTitle"
              className="field__control"
              placeholder="如 BOM、规格表、Dell 清单"
              maxLength={120}
            />
          </label>
          <label className="field">
            <span className="field__label">选择档案（PDF／图片／文件）</span>
            <input
              type="file"
              name="file"
              required
              accept="image/*,.pdf,.doc,.docx,.txt"
              className="field__control"
            />
          </label>
          {upState.error ? (
            <p className="form-msg--error">{upState.error}</p>
          ) : null}
          {upState.ok && upState.message ? (
            <p className="form-msg--ok">{upState.message}</p>
          ) : null}
          <button type="submit" disabled={upPending} className="btn-primary">
            {upPending ? "上传中…" : "上传附件"}
          </button>
        </form>
      ) : (
        <p className="muted">唯读：不可上传或删除附件</p>
      )}
    </div>
  );
}
