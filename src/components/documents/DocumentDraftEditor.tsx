"use client";

import { useActionState, useEffect, useState } from "react";
import {
  exportDocumentDocxAction,
  exportDocumentPdfAction,
  finalizeDocumentAction,
  reviseDocumentAction,
  saveDocumentBodyAction,
  type DocumentActionState,
} from "@/app/actions/documents";

type VersionRow = {
  id: string;
  revision: number;
  kind: string;
  instruction: string | null;
  createdAt: string;
};

const KIND_LABEL: Record<string, string> = {
  INITIAL: "初稿",
  REVISION: "改稿",
  FINAL: "定稿",
  MANUAL: "手改",
};

const initial: DocumentActionState = {};

export function DocumentDraftEditor({
  draftId,
  initialBody,
  status,
  canEdit,
  versions,
  pdfUrl,
  pdfFileName,
  docxUrl,
  docxFileName,
}: {
  draftId: string;
  initialBody: string;
  status: "DRAFT" | "FINAL";
  canEdit: boolean;
  versions: VersionRow[];
  pdfUrl: string | null;
  pdfFileName: string | null;
  docxUrl: string | null;
  docxFileName: string | null;
}) {
  const [body, setBody] = useState(initialBody);
  const [reviseState, reviseAction, revisePending] = useActionState(
    reviseDocumentAction,
    initial,
  );
  const [saveState, saveAction, savePending] = useActionState(
    saveDocumentBodyAction,
    initial,
  );
  const [finalState, finalAction, finalPending] = useActionState(
    finalizeDocumentAction,
    initial,
  );
  const [pdfState, pdfAction, pdfPending] = useActionState(
    exportDocumentPdfAction,
    initial,
  );
  const [docxState, docxAction, docxPending] = useActionState(
    exportDocumentDocxAction,
    initial,
  );

  useEffect(() => {
    if (reviseState.bodyText) setBody(reviseState.bodyText);
  }, [reviseState.bodyText]);
  useEffect(() => {
    if (saveState.bodyText) setBody(saveState.bodyText);
  }, [saveState.bodyText]);
  useEffect(() => {
    if (finalState.bodyText) setBody(finalState.bodyText);
  }, [finalState.bodyText]);
  useEffect(() => {
    if (pdfState.pdfUrl) {
      window.open(pdfState.pdfUrl, "_blank", "noopener,noreferrer");
    }
  }, [pdfState.pdfUrl]);
  useEffect(() => {
    if (docxState.docxUrl) {
      // Force download／open for mobile Safari／WeChat-friendly attachment flow
      const a = document.createElement("a");
      a.href = docxState.docxUrl;
      a.download = docxState.docxFileName || "document.docx";
      a.rel = "noopener";
      a.click();
    }
  }, [docxState.docxUrl, docxState.docxFileName]);

  const isFinal = status === "FINAL" || Boolean(finalState.ok && finalState.message === "已定稿");
  const flash =
    reviseState.error ||
    saveState.error ||
    finalState.error ||
    pdfState.error ||
    docxState.error ||
    reviseState.message ||
    saveState.message ||
    finalState.message ||
    pdfState.message ||
    docxState.message;

  function downloadText() {
    const blob = new Blob([body], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `document-${draftId.slice(0, 8)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const latestPdfUrl = pdfState.pdfUrl || pdfUrl;
  const latestDocxUrl = docxState.docxUrl || docxUrl;

  return (
    <div className="doc-draft-editor">
      <label className="field">
        <span className="field__label">
          正文{isFinal ? "（定稿）" : "（可编辑）"}
        </span>
        <textarea
          className="field__control"
          rows={14}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          readOnly={isFinal || !canEdit}
        />
      </label>

      {flash ? (
        <p
          className={
            reviseState.error ||
            saveState.error ||
            finalState.error ||
            pdfState.error ||
            docxState.error
              ? "form-msg--error"
              : "muted"
          }
          role="status"
          style={{ marginTop: "0.5rem" }}
        >
          {flash}
        </p>
      ) : null}

      {canEdit && !isFinal ? (
        <>
          <form action={saveAction} style={{ marginTop: "0.75rem" }}>
            <input type="hidden" name="draftId" value={draftId} />
            <input type="hidden" name="bodyText" value={body} />
            <button
              type="submit"
              className="btn-secondary"
              disabled={savePending}
            >
              {savePending ? "保存中…" : "保存手改"}
            </button>
          </form>

          <form action={reviseAction} className="doc-revise" style={{ marginTop: "1rem" }}>
            <input type="hidden" name="draftId" value={draftId} />
            <label className="field">
              <span className="field__label">改稿说明</span>
              <textarea
                name="instruction"
                className="field__control"
                rows={3}
                placeholder="例如：语气更正式；补上交期与付款方式"
                required
              />
            </label>
            <button
              type="submit"
              className="btn-primary"
              style={{ marginTop: "0.65rem" }}
              disabled={revisePending}
            >
              {revisePending ? "改稿中…" : "多轮改稿"}
            </button>
          </form>

          <form action={finalAction} style={{ marginTop: "0.85rem" }}>
            <input type="hidden" name="draftId" value={draftId} />
            <input type="hidden" name="bodyText" value={body} />
            <button
              type="submit"
              className="btn-secondary"
              disabled={finalPending}
            >
              {finalPending ? "定稿中…" : "定稿"}
            </button>
          </form>
        </>
      ) : null}

      <div className="doc-export-row" role="group" aria-label="导出">
        <p className="doc-export-row__label">导出</p>
        <button
          type="button"
          className="btn-secondary doc-export-btn"
          onClick={downloadText}
        >
          导出文字（.txt）
        </button>
        <form action={pdfAction} className="doc-export-form">
          <input type="hidden" name="draftId" value={draftId} />
          <button
            type="submit"
            className="btn-primary doc-export-btn"
            disabled={pdfPending}
          >
            {pdfPending ? "生成 PDF…" : "导出 PDF"}
          </button>
        </form>
        <form action={docxAction} className="doc-export-form">
          <input type="hidden" name="draftId" value={draftId} />
          <button
            type="submit"
            className="btn-secondary doc-export-btn"
            disabled={docxPending}
          >
            {docxPending ? "生成 Word…" : "导出 Word（.docx）"}
          </button>
        </form>
        {latestPdfUrl ? (
          <a
            className="btn-secondary doc-export-btn"
            href={latestPdfUrl}
            target="_blank"
            rel="noreferrer"
            download={pdfState.pdfFileName || pdfFileName || undefined}
          >
            打开已生成 PDF
          </a>
        ) : null}
        {latestDocxUrl ? (
          <a
            className="btn-secondary doc-export-btn"
            href={latestDocxUrl}
            rel="noreferrer"
            download={docxState.docxFileName || docxFileName || "document.docx"}
          >
            下载已生成 Word
          </a>
        ) : null}
      </div>

      <section style={{ marginTop: "1.25rem" }}>
        <h2 style={{ fontSize: "1rem", margin: "0 0 0.5rem" }}>版本历史</h2>
        <ul className="todo-list" style={{ listStyle: "none", padding: 0, margin: 0 }}>
          {versions.map((v) => (
            <li
              key={v.id}
              style={{
                padding: "0.55rem 0",
                borderBottom: "1px solid #e2e8f0",
                fontSize: "0.88rem",
              }}
            >
              <strong>
                v{v.revision} · {KIND_LABEL[v.kind] || v.kind}
              </strong>
              <div className="muted">{v.createdAt}</div>
              {v.instruction ? (
                <div className="muted">说明：{v.instruction}</div>
              ) : null}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
