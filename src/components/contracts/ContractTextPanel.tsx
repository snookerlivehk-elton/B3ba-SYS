"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import type { AttachmentKind, ContractTextRole } from "@prisma/client";
import {
  confirmContractTextAction,
  deleteContractTextAction,
  explainContractDiffAction,
  runContractDiffAction,
  saveContractTextDraftAction,
  startOcrPipelineAction,
  type AttachmentActionState,
} from "@/app/actions/attachments";
import { CONTRACT_TEXT_ROLE_LABELS } from "@/lib/trading/attachments";
import type { DiffExplanation } from "@/lib/trading/contractDiffExplain";
import type { AttachmentRow } from "./ContractAttachmentsPanel";
import { ContractDiffView } from "./ContractDiffView";
import { ContractDualComparePanel } from "./ContractDualComparePanel";

export type ContractTextRow = {
  id: string;
  role: ContractTextRole;
  status: "DRAFT" | "CONFIRMED" | "SUPERSEDED";
  bodyText: string;
  ocrRaw: string | null;
  aiProofreadMeta: unknown;
  confirmedAt: string | null;
  updatedAt: string;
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

export function ContractTextPanel({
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
  texts: ContractTextRow[];
}) {
  const [role, setRole] = useState<ContractTextRole>("ORIGINAL");
  const [ocrState, ocrAction, ocrPending] = useActionState(
    startOcrPipelineAction,
    initial,
  );
  const [saveState, saveAction, savePending] = useActionState(
    saveContractTextDraftAction,
    initial,
  );
  const [confirmState, confirmAction, confirmPending] = useActionState(
    confirmContractTextAction,
    initial,
  );
  const [diffState, diffAction, diffPending] = useActionState(
    runContractDiffAction,
    initial,
  );
  const [delTextState, delTextAction, delTextPending] = useActionState(
    deleteContractTextAction,
    initial,
  );
  const [autoExplain, setAutoExplain] = useState<DiffExplanation | null>(null);
  const [explainPending, setExplainPending] = useState(false);

  const draft = useMemo(() => {
    const id = ocrState.draftId || saveState.draftId || confirmState.draftId;
    const candidates = texts.filter(
      (t) => t.role === role && t.status === "DRAFT",
    );
    if (id) {
      const hit =
        candidates.find((t) => t.id === id) || texts.find((t) => t.id === id);
      if (hit && hit.role === role && hit.status === "DRAFT") return hit;
    }
    return (
      candidates.sort(
        (a, b) => +new Date(b.updatedAt) - +new Date(a.updatedAt),
      )[0] ?? null
    );
  }, [texts, role, ocrState.draftId, saveState.draftId, confirmState.draftId]);

  const confirmed = useMemo(
    () => texts.find((t) => t.role === role && t.status === "CONFIRMED") ?? null,
    [texts, role],
  );

  const confirmedOriginal = texts.find(
    (t) => t.role === "ORIGINAL" && t.status === "CONFIRMED",
  );
  const confirmedSigned = texts.find(
    (t) => t.role === "SIGNED" && t.status === "CONFIRMED",
  );

  // Prefer AI text-slot summary when available; heuristic still shows instantly in the view.
  useEffect(() => {
    if (!confirmedOriginal || !confirmedSigned) {
      setAutoExplain(null);
      setExplainPending(false);
      return;
    }
    let cancelled = false;
    setExplainPending(true);
    const fd = new FormData();
    fd.set("subjectType", subjectType);
    fd.set("subjectId", subjectId);
    void explainContractDiffAction({}, fd)
      .then((res) => {
        if (cancelled || !res.explanation) return;
        setAutoExplain(res.explanation);
      })
      .finally(() => {
        if (!cancelled) setExplainPending(false);
      });
    return () => {
      cancelled = true;
    };
  }, [
    subjectType,
    subjectId,
    confirmedOriginal?.id,
    confirmedSigned?.id,
    confirmedOriginal?.updatedAt,
    confirmedSigned?.updatedAt,
  ]);

  const diffExplanation =
    diffState.explanation || diffState.diff?.explanation || autoExplain;

  const roleAttachments = attachments.filter((a) => {
    const map: Record<ContractTextRole, AttachmentKind> = {
      ORIGINAL: "ORIGINAL",
      SIGNED: "SIGNED",
    };
    return a.kind === map[role];
  });

  const draftBodyDefault =
    (ocrState.draftId && ocrState.draftBody) ||
    (saveState.draftId && saveState.draftBody) ||
    draft?.bodyText ||
    "";
  const notes = metaNotes(draft?.aiProofreadMeta);
  const spans = uncertainSpans(draft?.aiProofreadMeta);
  const flash =
    ocrState.error ||
    saveState.error ||
    confirmState.error ||
    ocrState.message ||
    saveState.message ||
    confirmState.message;

  return (
    <div className="contract-panel">
      <ContractDualComparePanel
        subjectType={subjectType}
        subjectId={subjectId}
        canEdit={canEdit}
        attachments={attachments}
      />

      <div className="contract-tabs" role="tablist">
        {(["ORIGINAL", "SIGNED"] as ContractTextRole[]).map((r) => (
          <button
            key={r}
            type="button"
            role="tab"
            aria-selected={role === r}
            className={
              role === r ? "contract-tabs__btn is-active" : "contract-tabs__btn"
            }
            onClick={() => setRole(r)}
          >
            {CONTRACT_TEXT_ROLE_LABELS[r]}
          </button>
        ))}
      </div>

      {confirmed ? (
        <div className="contract-confirmed">
          <p className="contract-confirmed__label">
            已确认{CONTRACT_TEXT_ROLE_LABELS[role]}
            {confirmed.confirmedAt
              ? ` · ${new Date(confirmed.confirmedAt).toLocaleString("zh-CN", {
                  timeZone: "Asia/Shanghai",
                })}`
              : ""}
          </p>
          <pre className="contract-pre">{confirmed.bodyText}</pre>
          {canEdit ? (
            <form action={delTextAction} className="contract-draft__actions">
              <input type="hidden" name="versionId" value={confirmed.id} />
              <button
                type="submit"
                className="btn-secondary btn-secondary--compact"
                disabled={delTextPending}
              >
                {delTextPending ? "删除中…" : "删除此文字"}
              </button>
            </form>
          ) : null}
          {delTextState.error ? (
            <p className="form-msg--error">{delTextState.error}</p>
          ) : null}
          {delTextState.ok && delTextState.message ? (
            <p className="form-msg--ok">{delTextState.message}</p>
          ) : null}
        </div>
      ) : (
        <p className="muted">尚无已确认的{CONTRACT_TEXT_ROLE_LABELS[role]}</p>
      )}

      {canEdit ? (
        <>
          <form action={ocrAction} className="contract-ocr">
            <input type="hidden" name="subjectType" value={subjectType} />
            <input type="hidden" name="subjectId" value={subjectId} />
            <input type="hidden" name="role" value={role} />
            <label className="field">
              <span className="field__label">从附件 OCR（可选）</span>
              <select
                name="attachmentId"
                className="field__control"
                defaultValue=""
              >
                <option value="">不选附件（仅贴上文字）</option>
                {roleAttachments.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.fileName}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span className="field__label">
                贴上／补充文字（仅贴上时不需 OCR／OpenRouter）
              </span>
              <textarea
                name="pasteText"
                rows={4}
                className="field__control"
                placeholder="粘贴合约文字…"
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
              {ocrPending ? "处理中…" : "OCR → AI 校对 → 生成草稿"}
            </button>
          </form>

          <form className="contract-draft">
            <input type="hidden" name="subjectType" value={subjectType} />
            <input type="hidden" name="subjectId" value={subjectId} />
            <input type="hidden" name="role" value={role} />
            {draft?.id || ocrState.draftId || saveState.draftId ? (
              <input
                type="hidden"
                name="draftId"
                value={draft?.id || ocrState.draftId || saveState.draftId || ""}
              />
            ) : null}
            <label className="field">
              <span className="field__label">
                可编辑草稿（确认前不会覆盖已确认文字）
              </span>
              <textarea
                key={draft?.id || `empty-${role}-${ocrState.draftId || ""}`}
                name="bodyText"
                rows={8}
                className="field__control"
                defaultValue={draftBodyDefault}
                required
                placeholder="在此编辑校对后的合约文字…"
              />
            </label>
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
            {flash && (ocrState.error || saveState.error || confirmState.error) ? (
              <p className="form-msg--error">
                {ocrState.error || saveState.error || confirmState.error}
              </p>
            ) : null}
            {flash &&
            !ocrState.error &&
            !saveState.error &&
            !confirmState.error &&
            (ocrState.message || saveState.message || confirmState.message) ? (
              <p className="form-msg--ok">
                {ocrState.message || saveState.message || confirmState.message}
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
                {confirmPending
                  ? "确认中…"
                  : `确认${CONTRACT_TEXT_ROLE_LABELS[role]}`}
              </button>
            </div>
            <p className="muted">
              确认后写入已确认文字；OCR／AI 不会自动覆盖。
            </p>
          </form>
        </>
      ) : (
        <p className="muted">唯读：不可 OCR／确认</p>
      )}

      <div className="contract-diff-block">
        <h3 className="contract-subheading">原文 vs 签回比对</h3>
        {!confirmedOriginal || !confirmedSigned ? (
          <p className="muted">
            需两侧皆已确认后可比对
            {!confirmedOriginal ? "（缺原文）" : ""}
            {!confirmedSigned ? "（缺签回）" : ""}
          </p>
        ) : (
          <>
            {canEdit ? (
              <form action={diffAction} className="contract-diff-run">
                <input type="hidden" name="subjectType" value={subjectType} />
                <input type="hidden" name="subjectId" value={subjectId} />
                {diffState.error ? (
                  <p className="form-msg--error">{diffState.error}</p>
                ) : null}
                {diffState.ok && diffState.message ? (
                  <p className="form-msg--ok">{diffState.message}</p>
                ) : null}
                <button
                  type="submit"
                  disabled={diffPending}
                  className="btn-secondary"
                >
                  {diffPending ? "比对中…" : "执行比对并写入日志"}
                </button>
              </form>
            ) : null}
            {explainPending && !diffExplanation ? (
              <p className="muted contract-diff-summary-loading">
                正在生成严重度标注…
              </p>
            ) : null}
            <ContractDiffView
              original={confirmedOriginal.bodyText}
              signed={confirmedSigned.bodyText}
              chunks={diffState.diff?.chunks}
              explanation={diffExplanation}
            />
          </>
        )}
      </div>
    </div>
  );
}
