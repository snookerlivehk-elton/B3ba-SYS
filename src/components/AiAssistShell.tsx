"use client";

import { useState } from "react";

/** Optional AI intake shell — stub only; hand-fill remains primary path. */
export function AiAssistShell({
  pastePlaceholder,
}: {
  pastePlaceholder: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <section className="supply-ai">
      <button
        type="button"
        className="supply-ai__toggle"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        {open ? "▾" : "▸"} AI 辅助录入（可选壳）
      </button>
      {open ? (
        <div className="supply-ai__body">
          <p className="muted" style={{ marginTop: 0 }}>
            图／档／文 → 填模版。本期为壳：无 OpenRouter key 时降级手填，不挡保存。
          </p>
          <label className="field">
            <span className="field__label">图片／档案（暂不可用）</span>
            <input
              type="file"
              disabled
              className="field__control"
              accept="image/*,.pdf,.txt"
            />
          </label>
          <label className="field">
            <span className="field__label">粘贴文字（暂不可用）</span>
            <textarea
              disabled
              rows={3}
              placeholder={pastePlaceholder}
              className="field__control"
            />
          </label>
          <button type="button" disabled className="btn-primary">
            解析并填入（未接 AI）
          </button>
        </div>
      ) : null}
    </section>
  );
}
