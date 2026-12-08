"use client";

import { useRef, useState, useTransition } from "react";
import {
  ocrIntakeMediaAction,
  parseIntakeTextAction,
} from "@/app/actions/intake";
import {
  matchMultiSelectValues,
  titleAfterIntakeApply,
} from "@/lib/ai/applyIntakeSuggestion";
import type { IntakeFillSuggestion, IntakeKind } from "@/lib/ai/intakeFill";
import { mergeOcrIntoPaste } from "@/lib/ocr/intakeMedia";
import { prepareIntakeOcrFiles } from "@/lib/ocr/prepareIntakeOcrFiles";

function setInputValue(name: string, value: string) {
  const el = document.querySelector<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(
    `form [name="${name}"]`,
  );
  if (!el) return;
  el.value = value;
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
}

function readFormSnapshot(form: HTMLFormElement) {
  const get = (name: string) => {
    const el = form.querySelector<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >(`[name="${name}"]`);
    return el?.value?.trim() || null;
  };
  const getNum = (name: string) => {
    const raw = get(name);
    if (raw == null || raw === "") return null;
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
  };
  const getChecks = (name: string) =>
    [
      ...form.querySelectorAll<HTMLInputElement>(
        `input[type="checkbox"][name="${name}"]:checked`,
      ),
    ].map((b) => b.value);

  return {
    packageTag: get("packageTag"),
    brand: get("brand"),
    model: get("model"),
    nicLabel: get("nicLabel"),
    tradeLocations: getChecks("tradeLocations"),
    quoteMin: getNum("quoteMin"),
    quoteMax: getNum("quoteMax"),
    currencies: getChecks("currencies"),
  };
}

function applyMultiSelect(
  form: HTMLFormElement,
  field: "tradeLocations" | "paymentMethods" | "currencies",
  values: string[],
) {
  if (!values.length) return;
  const boxes = [
    ...form.querySelectorAll<HTMLInputElement>(
      `input[type="checkbox"][name="${field}"]`,
    ),
  ];
  const options = boxes.map((b) => b.value);
  const { matched, unmatched } = matchMultiSelectValues(values, options);
  const matchedSet = new Set(matched);

  for (const box of boxes) {
    const on = matchedSet.has(box.value);
    if (box.checked !== on) {
      box.checked = on;
      box.dispatchEvent(new Event("input", { bubbles: true }));
      box.dispatchEvent(new Event("change", { bubbles: true }));
    }
  }

  if (unmatched.length) {
    setInputValue(`${field}Custom`, unmatched.join("、"));
  }
}

function applySuggestion(suggestion: IntakeFillSuggestion) {
  const form = document.querySelector("form");
  if (!form) return;

  if (suggestion.packageTag) setInputValue("packageTag", suggestion.packageTag);
  if (suggestion.brand != null) setInputValue("brand", suggestion.brand);
  if (suggestion.model != null) setInputValue("model", suggestion.model);
  if (suggestion.nicLabel != null) setInputValue("nicLabel", suggestion.nicLabel);
  if (suggestion.currencies?.length) {
    applyMultiSelect(form, "currencies", suggestion.currencies);
  } else if (suggestion.currency != null) {
    applyMultiSelect(form, "currencies", [suggestion.currency]);
  }
  if (suggestion.quantityAvailable != null) {
    setInputValue("quantityAvailable", String(suggestion.quantityAvailable));
  }
  if (suggestion.moq != null) setInputValue("moq", String(suggestion.moq));
  if (suggestion.costMin != null) {
    setInputValue("costMin", String(suggestion.costMin));
  }
  if (suggestion.costMax != null) {
    setInputValue("costMax", String(suggestion.costMax));
  }
  if (suggestion.quoteMin != null) {
    setInputValue("quoteMin", String(suggestion.quoteMin));
  }
  if (suggestion.quoteMax != null) {
    setInputValue("quoteMax", String(suggestion.quoteMax));
  }
  if (suggestion.templateNote != null) {
    setInputValue("templateNote", suggestion.templateNote);
  }

  if (suggestion.offlineCollect != null) {
    const val = suggestion.offlineCollect ? "Y" : "N";
    const supplyRadio = form.querySelector<HTMLInputElement>(
      `input[name="offlineCollect"][value="${val}"]`,
    );
    if (supplyRadio) {
      supplyRadio.checked = true;
      supplyRadio.dispatchEvent(new Event("change", { bubbles: true }));
    }
    // Customer form uses needsOfflineCollect; reuse offlineCollect AI signal
    const customerRadio = form.querySelector<HTMLInputElement>(
      `input[name="needsOfflineCollect"][value="${val}"]`,
    );
    if (customerRadio) {
      customerRadio.checked = true;
      customerRadio.dispatchEvent(new Event("change", { bubbles: true }));
    }
  }

  applyMultiSelect(form, "tradeLocations", suggestion.tradeLocations ?? []);
  applyMultiSelect(form, "paymentMethods", suggestion.paymentMethods ?? []);

  // Same title builder as create/update actions — refresh after DOM patch.
  const title = titleAfterIntakeApply(suggestion, readFormSnapshot(form));
  if (title) setInputValue("title", title);
}

/** Optional AI intake — image/PDF OCR → paste → lexicon (+ OpenRouter text). */
export function AiAssistShell({
  pastePlaceholder,
  kind,
}: {
  pastePlaceholder: string;
  kind: IntakeKind;
}) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [notes, setNotes] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [fileSummary, setFileSummary] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [ocrPending, setOcrPending] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const busy = pending || ocrPending;

  async function runOcrFromFiles(fileList: FileList | null) {
    if (!fileList?.length) return;
    setError(null);
    setOcrPending(true);
    try {
      const files = [...fileList];
      setFileSummary(files.map((f) => f.name).join("、"));
      const prepared = await prepareIntakeOcrFiles(files);
      const result = await ocrIntakeMediaAction({ images: prepared.images });
      const allNotes = [...prepared.notes, ...result.notes];
      setNotes(allNotes);
      if (result.text.trim()) {
        setText((prev) => mergeOcrIntoPaste(prev, result.text));
      }
      if (result.error) {
        setError(result.error);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "图片／PDF 识别失败");
    } finally {
      setOcrPending(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  return (
    <section className="supply-ai">
      <button
        type="button"
        className="supply-ai__toggle"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        {open ? "▾" : "▸"} AI 辅助录入（图片 OCR＋词表）
      </button>
      {open ? (
        <div className="supply-ai__body">
          <p className="muted" style={{ marginTop: 0 }}>
            上传图片／PDF 识别到粘贴框，可再改字，再「解析并填入」。识别不存附件；无
            key 时贴字＋词表仍可用，不挡保存。
          </p>

          <div className="supply-ai__media">
            <label className="field supply-ai__upload">
              <span className="field__label">图片／PDF</span>
              <input
                ref={fileRef}
                type="file"
                accept="image/*,application/pdf"
                multiple
                className="field__control supply-ai__file"
                disabled={busy}
                onChange={(e) => {
                  void runOcrFromFiles(e.target.files);
                }}
              />
            </label>
            {fileSummary ? (
              <p className="muted supply-ai__file-summary">{fileSummary}</p>
            ) : null}
            {ocrPending ? (
              <p className="muted supply-ai__ocr-status">识别中…</p>
            ) : null}
          </div>

          <label className="field">
            <span className="field__label">粘贴文字</span>
            <textarea
              rows={4}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={pastePlaceholder}
              className="field__control"
              disabled={ocrPending}
            />
          </label>
          {error ? <p className="form-msg--error">{error}</p> : null}
          {notes.length > 0 ? (
            <ul className="muted" style={{ fontSize: "0.85rem", paddingLeft: "1.1rem" }}>
              {notes.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          ) : null}
          <button
            type="button"
            className="btn-primary"
            disabled={busy || !text.trim()}
            onClick={() => {
              setError(null);
              startTransition(async () => {
                try {
                  const result = await parseIntakeTextAction({
                    kind,
                    text,
                  });
                  applySuggestion(result.suggestion);
                  setNotes(result.notes);
                } catch (e) {
                  setError(e instanceof Error ? e.message : "解析失败");
                }
              });
            }}
          >
            {pending ? "解析中…" : "解析并填入"}
          </button>
        </div>
      ) : null}
    </section>
  );
}
