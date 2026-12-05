"use client";

import { useState, useTransition } from "react";
import { parseIntakeTextAction } from "@/app/actions/intake";
import {
  matchMultiSelectValues,
  titleAfterIntakeApply,
} from "@/lib/ai/applyIntakeSuggestion";
import type { IntakeFillSuggestion, IntakeKind } from "@/lib/ai/intakeFill";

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
    currency: get("currency"),
  };
}

function applyMultiSelect(
  form: HTMLFormElement,
  field: "tradeLocations" | "paymentMethods",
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
  if (suggestion.currency != null) setInputValue("currency", suggestion.currency);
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
    const radio = form.querySelector<HTMLInputElement>(
      `input[name="offlineCollect"][value="${val}"]`,
    );
    if (radio) {
      radio.checked = true;
      radio.dispatchEvent(new Event("change", { bubbles: true }));
    }
  }

  applyMultiSelect(form, "tradeLocations", suggestion.tradeLocations ?? []);
  applyMultiSelect(form, "paymentMethods", suggestion.paymentMethods ?? []);

  // Same title builder as create/update actions — refresh after DOM patch.
  const title = titleAfterIntakeApply(suggestion, readFormSnapshot(form));
  if (title) setInputValue("title", title);
}

/** Optional AI intake — maps text via historical field lexicon (+ OpenRouter when set). */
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
  const [pending, startTransition] = useTransition();

  return (
    <section className="supply-ai">
      <button
        type="button"
        className="supply-ai__toggle"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        {open ? "▾" : "▸"} AI 辅助录入（历史字段词表）
      </button>
      {open ? (
        <div className="supply-ai__body">
          <p className="muted" style={{ marginTop: 0 }}>
            粘贴盘口／询价文字 → 按历史字段值映射填入。无 OpenRouter 时用词表关键词；不挡保存。
          </p>
          <label className="field">
            <span className="field__label">粘贴文字</span>
            <textarea
              rows={4}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={pastePlaceholder}
              className="field__control"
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
            disabled={pending || !text.trim()}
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
