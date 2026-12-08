"use client";

import {
  useActionState,
  useMemo,
  useState,
  useTransition,
} from "react";
import {
  confirmSpecTextAction,
  deleteSpecTextAction,
  generateSpecPdfAction,
  saveSpecTextDraftAction,
  startSpecOcrPipelineAction,
  type AttachmentActionState,
} from "@/app/actions/attachments";
import {
  attachmentDisplayLabel,
  formatSpecBomRowsJson,
  parseSpecBomRows,
  type SpecBomRow,
} from "@/lib/trading/specBom";
import type { AttachmentRow } from "@/components/contracts/ContractAttachmentsPanel";

export type SpecTextRow = {
  id: string;
  status: "DRAFT" | "CONFIRMED" | "SUPERSEDED";
  bodyText: string;
  structuredRows: SpecBomRow[];
  ocrRaw: string | null;
  aiProofreadMeta: unknown;
  sourceAttachmentId: string | null;
  confirmedAt: string | null;
  updatedAt: string;
  pdfFileUrl: string | null;
  pdfFileName: string | null;
};

const initial: AttachmentActionState = {};

function metaNotes(meta: unknown): string[] {
  if (!meta || typeof meta !== "object") return [];
  const notes = (meta as { notes?: unknown }).notes;
  if (!Array.isArray(notes)) return [];
  return notes.filter((n): n is string => typeof n === "string");
}

function uncertainSpans(
  meta: unknown,
): Array<{ text: string; reason?: string }> {
  if (!meta || typeof meta !== "object") return [];
  const spans = (meta as { uncertainSpans?: unknown }).uncertainSpans;
  if (!Array.isArray(spans)) return [];
  return spans.filter(
    (s): s is { text: string; reason?: string } =>
      Boolean(s) && typeof (s as { text?: unknown }).text === "string",
  );
}

function SpecRowsTable({ rows }: { rows: SpecBomRow[] }) {
  if (rows.length === 0) {
    return <p className="muted">无结构化表列</p>;
  }
  return (
    <div className="spec-table-wrap">
      <table className="spec-table">
        <thead>
          <tr>
            <th>PN</th>
            <th>描述</th>
            <th>数量</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={`${r.module}-${i}`}>
              <td>{r.module || "—"}</td>
              <td>{r.description || "—"}</td>
              <td className="spec-table__qty">{r.qty || "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Button + startTransition (no <form>) — avoids nested-form hydration. */
function SpecPdfDownloadButton({
  versionId,
  existingUrl,
  existingName,
}: {
  versionId: string;
  existingUrl?: string | null;
  existingName?: string | null;
}) {
  const [pdfState, setPdfState] = useState<AttachmentActionState>(initial);
  const [pdfPending, startTransition] = useTransition();

  const linkUrl = pdfState.pdfUrl || existingUrl || null;
  const linkName = pdfState.pdfFileName || existingName || "规格.pdf";
  const [dlError, setDlError] = useState<string | null>(null);
  const [dlPending, setDlPending] = useState(false);

  async function downloadPdf() {
    if (!linkUrl) return;
    setDlError(null);
    setDlPending(true);
    try {
      const { downloadBlobFromUrl } = await import("@/lib/oss/downloadBlob");
      await downloadBlobFromUrl(linkUrl, linkName);
    } catch (e) {
      setDlError(e instanceof Error ? e.message : "下载 PDF 失败");
    } finally {
      setDlPending(false);
    }
  }

  return (
    <div className="spec-pdf-actions">
      <button
        type="button"
        disabled={pdfPending}
        className="btn-secondary spec-pdf-btn"
        onClick={() => {
          startTransition(async () => {
            const fd = new FormData();
            fd.set("versionId", versionId);
            const next = await generateSpecPdfAction(initial, fd);
            setPdfState(next);
            if (next.ok && next.pdfUrl) {
              try {
                const { downloadBlobFromUrl } = await import(
                  "@/lib/oss/downloadBlob"
                );
                await downloadBlobFromUrl(
                  next.pdfUrl,
                  next.pdfFileName || linkName,
                );
              } catch (e) {
                setDlError(
                  e instanceof Error ? e.message : "下载 PDF 失败",
                );
              }
            }
          });
        }}
      >
        {pdfPending
          ? "生成中…"
          : existingUrl || pdfState.pdfUrl
            ? "重新生成／下载 PDF"
            : "生成／下载 PDF"}
      </button>
      {linkUrl ? (
        <button
          type="button"
          className="btn-primary spec-pdf-btn"
          disabled={dlPending || pdfPending}
          onClick={() => void downloadPdf()}
        >
          {dlPending ? "下载中…" : "下载 PDF"}
        </button>
      ) : null}
      {pdfState.error ? (
        <p className="form-msg--error">{pdfState.error}</p>
      ) : null}
      {dlError ? <p className="form-msg--error">{dlError}</p> : null}
      {pdfState.ok && pdfState.message ? (
        <p className="form-msg--ok">{pdfState.message}</p>
      ) : null}
    </div>
  );
}

export function SpecExtractPanel({
  subjectType,
  subjectId,
  canEdit,
  attachments,
  texts,
}: {
  subjectType: "SUPPLY_OFFER" | "CUSTOMER_LEAD";
  subjectId: string;
  canEdit: boolean;
  attachments: AttachmentRow[];
  texts: SpecTextRow[];
}) {
  const specAttachments = useMemo(
    () => attachments.filter((a) => a.kind === "SPEC"),
    [attachments],
  );

  const [selectedAttachmentId, setSelectedAttachmentId] = useState(
    () => specAttachments[0]?.id || "",
  );

  const [ocrState, ocrAction, ocrPending] = useActionState(
    startSpecOcrPipelineAction,
    initial,
  );
  const [saveState, saveAction, savePending] = useActionState(
    saveSpecTextDraftAction,
    initial,
  );
  const [confirmState, confirmAction, confirmPending] = useActionState(
    confirmSpecTextAction,
    initial,
  );
  const [delSpecState, delSpecAction, delSpecPending] = useActionState(
    deleteSpecTextAction,
    initial,
  );

  const activeAttachmentId =
    selectedAttachmentId ||
    ocrState.draftId ||
    saveState.draftId ||
    specAttachments[0]?.id ||
    "";

  const draft = useMemo(() => {
    const id = ocrState.draftId || saveState.draftId || confirmState.draftId;
    const candidates = texts.filter((t) => {
      if (t.status !== "DRAFT") return false;
      if (activeAttachmentId) {
        return t.sourceAttachmentId === activeAttachmentId;
      }
      return !t.sourceAttachmentId;
    });
    if (id) {
      const hit =
        candidates.find((t) => t.id === id) || texts.find((t) => t.id === id);
      if (hit && hit.status === "DRAFT") return hit;
    }
    return (
      candidates.sort(
        (a, b) => +new Date(b.updatedAt) - +new Date(a.updatedAt),
      )[0] ?? null
    );
  }, [
    texts,
    activeAttachmentId,
    ocrState.draftId,
    saveState.draftId,
    confirmState.draftId,
  ]);

  const confirmedForAttachment = useMemo(() => {
    if (!activeAttachmentId) {
      return (
        texts.find(
          (t) => t.status === "CONFIRMED" && !t.sourceAttachmentId,
        ) ?? null
      );
    }
    return (
      texts.find(
        (t) =>
          t.status === "CONFIRMED" &&
          t.sourceAttachmentId === activeAttachmentId,
      ) ?? null
    );
  }, [texts, activeAttachmentId]);

  /** After confirm action, draftId points at the newly confirmed version. */
  const justConfirmed = useMemo(() => {
    if (!confirmState.ok || !confirmState.draftId) return null;
    return (
      texts.find(
        (t) => t.id === confirmState.draftId && t.status === "CONFIRMED",
      ) ??
      ({
        id: confirmState.draftId,
        status: "CONFIRMED" as const,
        pdfFileUrl: null,
        pdfFileName: null,
      } satisfies Pick<
        SpecTextRow,
        "id" | "status" | "pdfFileUrl" | "pdfFileName"
      >)
    );
  }, [confirmState.ok, confirmState.draftId, texts]);

  const allConfirmed = texts.filter((t) => t.status === "CONFIRMED");

  const draftBodyDefault =
    (ocrState.draftId && ocrState.draftBody) ||
    (saveState.draftId && saveState.draftBody) ||
    draft?.bodyText ||
    "";
  const draftRowsDefault =
    (ocrState.draftId && ocrState.draftRowsJson) ||
    (saveState.draftId && saveState.draftRowsJson) ||
    formatSpecBomRowsJson(draft?.structuredRows || []);

  const notes = metaNotes(draft?.aiProofreadMeta);
  const spans = uncertainSpans(draft?.aiProofreadMeta);
  const flashError =
    ocrState.error || saveState.error || confirmState.error;
  const flashOk =
    !flashError &&
    (ocrState.message || saveState.message || confirmState.message);

  return (
    <div className="contract-panel">
      <p className="muted">
        上传 SPEC 图片后在此 OCR → AI 校对 → 确认。确认后可下载 PDF（表列＋全文）；不自动回填货／客模版字段。
      </p>

      {allConfirmed.length > 0 ? (
        <div className="spec-confirmed-list">
          <h3 className="contract-subheading">已确认提取</h3>
          {allConfirmed.map((c) => {
            const att = attachments.find((a) => a.id === c.sourceAttachmentId);
            const label = att
              ? attachmentDisplayLabel({
                  displayTitle: att.displayTitle,
                  fileName: att.fileName,
                })
              : "手贴规格";
            return (
              <div key={c.id} className="spec-confirmed">
                <p className="contract-confirmed__label">
                  {label}
                  {c.confirmedAt
                    ? ` · ${new Date(c.confirmedAt).toLocaleString("zh-CN", {
                        timeZone: "Asia/Shanghai",
                      })}`
                    : ""}
                </p>
                <SpecRowsTable rows={c.structuredRows} />
                <pre className="contract-pre">{c.bodyText}</pre>
                <div className="contract-draft__actions">
                  <SpecPdfDownloadButton
                    versionId={c.id}
                    existingUrl={c.pdfFileUrl}
                    existingName={c.pdfFileName}
                  />
                  {canEdit ? (
                    <form action={delSpecAction}>
                      <input type="hidden" name="versionId" value={c.id} />
                      <button
                        type="submit"
                        className="btn-secondary btn-secondary--compact"
                        disabled={delSpecPending}
                      >
                        {delSpecPending ? "删除中…" : "删除此提取"}
                      </button>
                    </form>
                  ) : null}
                </div>
              </div>
            );
          })}
          {delSpecState.error ? (
            <p className="form-msg--error">{delSpecState.error}</p>
          ) : null}
          {delSpecState.ok && delSpecState.message ? (
            <p className="form-msg--ok">{delSpecState.message}</p>
          ) : null}
        </div>
      ) : (
        <p className="muted">尚无已确认的规格／BOM 提取</p>
      )}

      {canEdit ? (
        <>
          <form action={ocrAction} className="contract-ocr">
            <input type="hidden" name="subjectType" value={subjectType} />
            <input type="hidden" name="subjectId" value={subjectId} />
            <label className="field">
              <span className="field__label">从 SPEC 附件 OCR（可选）</span>
              <select
                name="attachmentId"
                className="field__control"
                value={selectedAttachmentId}
                onChange={(e) => setSelectedAttachmentId(e.target.value)}
              >
                <option value="">不选附件（仅贴上文字）</option>
                {specAttachments.map((a) => (
                  <option key={a.id} value={a.id}>
                    {attachmentDisplayLabel({
                      displayTitle: a.displayTitle,
                      fileName: a.fileName,
                    })}
                  </option>
                ))}
              </select>
            </label>
            {specAttachments.length === 0 ? (
              <p className="muted">请先在上方附件区上传类型为「规格／BOM」的图片</p>
            ) : null}
            <label className="field">
              <span className="field__label">
                贴上／补充文字（仅贴上时不需 OCR／OpenRouter）
              </span>
              <textarea
                name="pasteText"
                rows={4}
                className="field__control"
                placeholder="粘贴规格／BOM 文字…"
                defaultValue=""
              />
            </label>
            <p className="muted">
              无附件时请先贴上文字；选附件做图片 OCR 需伺服器配置
              OPENROUTER_API_KEY＋Vision 模型。
            </p>
            {ocrState.error ? (
              <p className="form-msg--error">{ocrState.error}</p>
            ) : null}
            {ocrState.ok && ocrState.message ? (
              <p className="form-msg--ok">{ocrState.message}</p>
            ) : null}
            <button type="submit" disabled={ocrPending} className="btn-primary">
              {ocrPending ? "处理中…" : "OCR → AI 提取 → 生成草稿"}
            </button>
          </form>

          <form className="contract-draft">
            <input type="hidden" name="subjectType" value={subjectType} />
            <input type="hidden" name="subjectId" value={subjectId} />
            <input
              type="hidden"
              name="attachmentId"
              value={selectedAttachmentId}
            />
            {draft?.id || ocrState.draftId || saveState.draftId ? (
              <input
                type="hidden"
                name="draftId"
                value={draft?.id || ocrState.draftId || saveState.draftId || ""}
              />
            ) : null}
            <label className="field">
              <span className="field__label">
                可编辑全文（确认前不会覆盖已确认文字）
              </span>
              <textarea
                key={
                  draft?.id || `empty-body-${ocrState.draftId || ""}`
                }
                name="bodyText"
                rows={6}
                className="field__control"
                defaultValue={draftBodyDefault}
                placeholder="在此编辑校对后的规格全文…"
              />
            </label>
            <label className="field">
              <span className="field__label">
                结构化表列 JSON（module=PN / description / qty）
              </span>
              <textarea
                key={
                  draft?.id || `empty-rows-${ocrState.draftId || ""}`
                }
                name="structuredRowsJson"
                rows={8}
                className="field__control field__control--mono"
                defaultValue={draftRowsDefault}
                placeholder='[{"module":"CPU","description":"...","qty":"2"}]'
                spellCheck={false}
              />
            </label>
            {draft || ocrState.draftRowsJson ? (
              <SpecRowsTable
                rows={parseSpecBomRows(
                  ocrState.draftRowsJson ||
                    saveState.draftRowsJson ||
                    draft?.structuredRows ||
                    [],
                )}
              />
            ) : null}
            {notes.length > 0 ? (
              <ul className="contract-notes">
                {notes.map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
            ) : null}
            {spans.length > 0 ? (
              <div className="contract-uncertain">
                <p className="contract-uncertain__title">
                  不确定处（请人工核对）
                </p>
                <ul>
                  {spans.map((s) => (
                    <li key={`${s.text}-${s.reason || ""}`}>
                      <code>{s.text}</code>
                      {s.reason ? ` — ${s.reason}` : ""}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
            {flashError ? (
              <p className="form-msg--error">{flashError}</p>
            ) : null}
            {flashOk ? <p className="form-msg--ok">{flashOk}</p> : null}
            {confirmedForAttachment ? (
              <p className="muted">
                当前附件已有确认版；再次确认将取代旧版（旧版标为 SUPERSEDED）。
              </p>
            ) : null}
            <div className="contract-draft__actions">
              <button
                type="submit"
                formAction={saveAction}
                disabled={savePending}
                className="btn-secondary"
              >
                {savePending ? "保存中…" : "保存草稿"}
              </button>
              <button
                type="submit"
                formAction={confirmAction}
                disabled={confirmPending}
                className="btn-primary"
              >
                {confirmPending ? "确认中…" : "确认规格／BOM"}
              </button>
            </div>
            <p className="muted">
              确认后写入全文＋表列；OCR／AI 不会自动覆盖；不会回填模版。
            </p>
          </form>
          {justConfirmed || confirmedForAttachment ? (
            <div className="spec-pdf-near-confirm">
              <p className="muted">确认后可下载 PDF（表列＋全文）：</p>
              <SpecPdfDownloadButton
                versionId={justConfirmed?.id || confirmedForAttachment!.id}
                existingUrl={
                  justConfirmed && "pdfFileUrl" in justConfirmed
                    ? justConfirmed.pdfFileUrl
                    : confirmedForAttachment?.pdfFileUrl
                }
                existingName={
                  justConfirmed && "pdfFileName" in justConfirmed
                    ? justConfirmed.pdfFileName
                    : confirmedForAttachment?.pdfFileName
                }
              />
            </div>
          ) : null}
        </>
      ) : (
        <>
          <p className="muted">唯读：不可 OCR／确认（仍可下载已确认 PDF）</p>
          {confirmedForAttachment ? (
            <SpecPdfDownloadButton
              versionId={confirmedForAttachment.id}
              existingUrl={confirmedForAttachment.pdfFileUrl}
              existingName={confirmedForAttachment.pdfFileName}
            />
          ) : null}
        </>
      )}
    </div>
  );
}
