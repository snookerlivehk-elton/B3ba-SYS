"use client";

import { useActionState, useEffect, useState } from "react";
import {
  standaloneDualFileContractCompareAction,
  type AttachmentActionState,
} from "@/app/actions/attachments";
import { ContractDiffView } from "./ContractDiffView";

const initial: AttachmentActionState = {};

/**
 * Primary dual-file compare UI (主导航「文件比對」).
 * Preview-only; not tied to a supply／customer record.
 */
export function ContractDualComparePanel({ canEdit }: { canEdit: boolean }) {
  const [compareState, compareAction, comparePending] = useActionState(
    standaloneDualFileContractCompareAction,
    initial,
  );
  const [previewDismissed, setPreviewDismissed] = useState(false);
  const preview = compareState.dualPreview;
  const showPreview = Boolean(preview) && !previewDismissed;

  useEffect(() => {
    if (compareState.dualPreview) setPreviewDismissed(false);
  }, [compareState.dualPreview]);

  if (!canEdit) {
    return (
      <div className="contract-dual contract-dual--standalone">
        <p className="muted">唯读：不可上传或一键比对</p>
      </div>
    );
  }

  return (
    <div className="contract-dual contract-dual--standalone">
      <p className="contract-dual__hint">
        文件A＝原文 · 文件B＝签回。一键 OCR／抽取并生成严重度标注报告。结果预览不写入货／客纪录（关联入库可后期开启）。
      </p>

      <form action={compareAction} className="contract-dual__form">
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
            <label className="field">
              <span className="field__label">或贴上文字（可选）</span>
              <textarea
                name="pasteTextA"
                rows={4}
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
            <label className="field">
              <span className="field__label">或贴上文字（可选）</span>
              <textarea
                name="pasteTextB"
                rows={4}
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
          <h2 className="contract-dual__preview-title">比对报告</h2>
          <ContractDiffView
            original={preview.originalText}
            signed={preview.signedText}
            chunks={preview.diff.chunks}
            explanation={preview.explanation}
          />
        </div>
      ) : null}
    </div>
  );
}
