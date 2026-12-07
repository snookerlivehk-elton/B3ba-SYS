"use client";

import {
  useActionState,
  useEffect,
  useState,
  useTransition,
  type FormEvent,
} from "react";
import {
  standaloneDualFileContractCompareAction,
  type AttachmentActionState,
} from "@/app/actions/attachments";
import { prepareDualCompareSideFile } from "@/lib/ocr/prepareDualCompareSide";
import {
  SERVER_ACTIONS_BODY_SIZE_LIMIT_BYTES,
  estimateFormDataPayloadBytes,
  isServerActionBodyTooLargeError,
  serverActionBodyTooLargeMessage,
} from "@/lib/ocr/serverActionBodyLimit";
import { ContractDiffView } from "./ContractDiffView";

const initial: AttachmentActionState = {};

/**
 * Primary dual-file compare UI (主导航「文件比對」).
 * Preview-only; not tied to a supply／customer record.
 * PDF／图片在浏览器先转成页图再送 Vision OCR（与 AI 填表／文件生成一致）。
 */
export function ContractDualComparePanel({ canEdit }: { canEdit: boolean }) {
  const [compareState, compareAction, comparePending] = useActionState(
    standaloneDualFileContractCompareAction,
    initial,
  );
  const [previewDismissed, setPreviewDismissed] = useState(false);
  const [prepError, setPrepError] = useState<string | null>(null);
  const [prepPending, setPrepPending] = useState(false);
  const [, startCompare] = useTransition();
  const preview = compareState.dualPreview;
  const showPreview = Boolean(preview) && !previewDismissed;
  const busy = comparePending || prepPending;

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

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    setPrepError(null);
    setPrepPending(true);
    try {
      const fdIn = new FormData(form);
      const fileA = fdIn.get("fileA");
      const fileB = fdIn.get("fileB");
      const pasteA = String(fdIn.get("pasteTextA") || "");
      const pasteB = String(fdIn.get("pasteTextB") || "");

      const sideA = await prepareDualCompareSideFile(
        fileA instanceof File && fileA.size > 0 ? fileA : null,
      );
      const sideB = await prepareDualCompareSideFile(
        fileB instanceof File && fileB.size > 0 ? fileB : null,
      );

      const mergedPasteA = [pasteA.trim(), sideA.pasteFromFile]
        .filter(Boolean)
        .join("\n\n");
      const mergedPasteB = [pasteB.trim(), sideB.pasteFromFile]
        .filter(Boolean)
        .join("\n\n");

      const out = new FormData();
      out.set("pasteTextA", mergedPasteA);
      out.set("pasteTextB", mergedPasteB);
      out.set("imagesJsonA", JSON.stringify(sideA.images));
      out.set("imagesJsonB", JSON.stringify(sideB.images));

      const approxBytes = estimateFormDataPayloadBytes(out);
      if (approxBytes > SERVER_ACTIONS_BODY_SIZE_LIMIT_BYTES) {
        setPrepError(serverActionBodyTooLargeMessage());
        return;
      }

      startCompare(() => {
        void Promise.resolve(compareAction(out)).catch((err: unknown) => {
          setPrepError(
            isServerActionBodyTooLargeError(err)
              ? serverActionBodyTooLargeMessage()
              : err instanceof Error
                ? err.message
                : "比对请求失败",
          );
        });
      });
    } catch (err) {
      setPrepError(
        isServerActionBodyTooLargeError(err)
          ? serverActionBodyTooLargeMessage()
          : err instanceof Error
            ? err.message
            : "档案准备失败",
      );
    } finally {
      setPrepPending(false);
    }
  }

  return (
    <div className="contract-dual contract-dual--standalone">
      <p className="contract-dual__hint">
        文件A＝原文 · 文件B＝签回。上传图片／PDF 会先转成页图再 OCR；文字档案直接读取。一键生成严重度标注报告（预览不写入货／客纪录）。
      </p>

      <form onSubmit={onSubmit} className="contract-dual__form">
        <div className="contract-dual__slots">
          <fieldset className="contract-dual__slot">
            <legend className="contract-dual__legend">文件A＝原文</legend>
            <label className="field">
              <span className="field__label">上传档案</span>
              <input
                type="file"
                name="fileA"
                accept="image/*,.pdf,.txt,.md,.csv"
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
                accept="image/*,.pdf,.txt,.md,.csv"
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

        {prepError ? <p className="form-msg--error">{prepError}</p> : null}
        {compareState.error ? (
          <p className="form-msg--error">{compareState.error}</p>
        ) : null}
        {compareState.ok && compareState.message && showPreview ? (
          <p className="form-msg--ok">{compareState.message}</p>
        ) : null}

        <button
          type="submit"
          className="btn-primary contract-dual__primary"
          disabled={busy}
        >
          {busy ? "OCR／比对中…" : "一键 OCR 并比对"}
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
