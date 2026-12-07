"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import {
  confirmDualFileContractCompareAction,
  dualFileContractCompareAction,
  type AttachmentActionState,
} from "@/app/actions/attachments";
import type { AttachmentRow } from "./ContractAttachmentsPanel";
import { ContractDiffView } from "./ContractDiffView";

const initial: AttachmentActionState = {};

export function ContractDualComparePanel({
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
  const [compareState, compareAction, comparePending] = useActionState(
    dualFileContractCompareAction,
    initial,
  );
  const [confirmState, confirmAction, confirmPending] = useActionState(
    confirmDualFileContractCompareAction,
    initial,
  );
  const formRef = useRef<HTMLFormElement>(null);
  const [previewDismissed, setPreviewDismissed] = useState(false);
  const preview = compareState.dualPreview;
  const showPreview = Boolean(preview) && !previewDismissed;

  const originalAttachments = attachments.filter((a) => a.kind === "ORIGINAL");
  const signedAttachments = attachments.filter((a) => a.kind === "SIGNED");

  useEffect(() => {
    if (compareState.dualPreview) setPreviewDismissed(false);
  }, [compareState.dualPreview]);

  useEffect(() => {
    if (confirmState.ok) {
      setPreviewDismissed(true);
      formRef.current?.reset();
    }
  }, [confirmState.ok]);

  if (!canEdit) {
    return (
      <div className="contract-dual">
        <h3 className="contract-subheading">双文件一键比对</h3>
        <p className="muted">唯读：不可上传或一键比对</p>
      </div>
    );
  }

  return (
    <div className="contract-dual">
      <h3 className="contract-subheading">双文件一键比对</h3>
      <p className="contract-dual__hint">
        文件A＝原文 · 文件B＝签回。一键 OCR／抽取并生成严重度标注预览；确认后才写入已确认文字。
      </p>

      <form ref={formRef} action={compareAction} className="contract-dual__form">
        <input type="hidden" name="subjectType" value={subjectType} />
        <input type="hidden" name="subjectId" value={subjectId} />

        <div className="contract-dual__slots">
          <fieldset className="contract-dual__slot">
            <legend className="contract-dual__legend">文件A＝原文</legend>
            <label className="field">
              <span className="field__label">上传档案</span>
              <input
                type="file"
                name="fileA"
                accept="image/*,.pdf,.doc,.docx,.txt"
                className="field__control"
              />
            </label>
            {originalAttachments.length > 0 ? (
              <label className="field">
                <span className="field__label">或选已有原文附件</span>
                <select
                  name="attachmentIdA"
                  className="field__control"
                  defaultValue=""
                >
                  <option value="">不选</option>
                  {originalAttachments.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.fileName}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
            <label className="field">
              <span className="field__label">或贴上文字（可选）</span>
              <textarea
                name="pasteTextA"
                rows={3}
                className="field__control"
                placeholder="无档案时可粘贴原文…"
                defaultValue=""
              />
            </label>
          </fieldset>

          <fieldset className="contract-dual__slot">
            <legend className="contract-dual__legend">文件B＝签回</legend>
            <label className="field">
              <span className="field__label">上传档案</span>
              <input
                type="file"
                name="fileB"
                accept="image/*,.pdf,.doc,.docx,.txt"
                className="field__control"
              />
            </label>
            {signedAttachments.length > 0 ? (
              <label className="field">
                <span className="field__label">或选已有签回附件</span>
                <select
                  name="attachmentIdB"
                  className="field__control"
                  defaultValue=""
                >
                  <option value="">不选</option>
                  {signedAttachments.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.fileName}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
            <label className="field">
              <span className="field__label">或贴上文字（可选）</span>
              <textarea
                name="pasteTextB"
                rows={3}
                className="field__control"
                placeholder="无档案时可粘贴签回…"
                defaultValue=""
              />
            </label>
          </fieldset>
        </div>

        {compareState.error ? (
          <p className="form-msg--error">{compareState.error}</p>
        ) : null}
        {compareState.ok && compareState.message && showPreview ? (
          <p className="form-msg--ok">{compareState.message}</p>
        ) : null}

        <button
          type="submit"
          className="btn-primary contract-dual__primary"
          disabled={comparePending}
        >
          {comparePending ? "OCR／比对中…" : "一键 OCR 并比对"}
        </button>
      </form>

      {showPreview && preview ? (
        <div className="contract-dual__preview">
          <h4 className="contract-dual__preview-title">比对预览（未写入）</h4>
          <ContractDiffView
            original={preview.originalText}
            signed={preview.signedText}
            chunks={preview.diff.chunks}
            explanation={preview.explanation}
          />

          <form action={confirmAction} className="contract-dual__confirm">
            <input type="hidden" name="subjectType" value={subjectType} />
            <input type="hidden" name="subjectId" value={subjectId} />
            <input
              type="hidden"
              name="originalText"
              value={preview.originalText}
            />
            <input type="hidden" name="signedText" value={preview.signedText} />
            <input
              type="hidden"
              name="originalOcrRaw"
              value={preview.originalOcrRaw || ""}
            />
            <input
              type="hidden"
              name="signedOcrRaw"
              value={preview.signedOcrRaw || ""}
            />
            <input
              type="hidden"
              name="originalAttachmentId"
              value={preview.originalAttachmentId || ""}
            />
            <input
              type="hidden"
              name="signedAttachmentId"
              value={preview.signedAttachmentId || ""}
            />
            <input
              type="hidden"
              name="originalMetaJson"
              value={preview.originalMetaJson}
            />
            <input
              type="hidden"
              name="signedMetaJson"
              value={preview.signedMetaJson}
            />
            {confirmState.error && !previewDismissed ? (
              <p className="form-msg--error">{confirmState.error}</p>
            ) : null}
            <button
              type="submit"
              className="btn-primary contract-dual__primary"
              disabled={confirmPending}
            >
              {confirmPending ? "写入中…" : "写入并确认"}
            </button>
            <p className="muted">
              确认后写入已确认原文／签回；OCR／AI 不会自动覆盖。
            </p>
          </form>
        </div>
      ) : null}

      {confirmState.ok && confirmState.message && previewDismissed ? (
        <p className="form-msg--ok">{confirmState.message}</p>
      ) : null}
    </div>
  );
}
