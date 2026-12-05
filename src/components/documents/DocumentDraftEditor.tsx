"use client";

import { useActionState, useEffect, useState } from "react";
import {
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
}: {
  draftId: string;
  initialBody: string;
  status: "DRAFT" | "FINAL";
  canEdit: boolean;
  versions: VersionRow[];
  pdfUrl: string | null;
  pdfFileName: string | null;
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

  const isFinal = status === "FINAL" || Boolean(finalState.ok && finalState.message === "已定稿");
  const flash =
    reviseState.error ||
    saveState.error ||
    finalState.error ||
    pdfState.error ||
    reviseState.message ||
    saveState.message ||
    finalState.message ||
    pdfState.message;

  function downloadText() {
    const blob = new Blob([body], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `document-${draftId.slice(0, 8)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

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
            pdfState.error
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

      <div
        className="doc-export-row"
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "0.5rem",
          marginTop: "1rem",
        }}
      >
        <button type="button" className="btn-secondary" onClick={downloadText}>
          导出文字（.txt）
        </button>
        <form action={pdfAction}>
          <input type="hidden" name="draftId" value={draftId} />
          <button
            type="submit"
            className="btn-primary"
            disabled={pdfPending}
          >
            {pdfPending ? "生成 PDF…" : "导出 PDF"}
          </button>
        </form>
        {(pdfState.pdfUrl || pdfUrl) && (
          <a
            className="btn-secondary"
            href={pdfState.pdfUrl || pdfUrl || "#"}
            target="_blank"
            rel="noreferrer"
            download={pdfState.pdfFileName || pdfFileName || undefined}
            style={{ textAlign: "center" }}
          >
            打开已生成 PDF
          </a>
        )}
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
