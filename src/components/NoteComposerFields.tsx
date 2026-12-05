"use client";

import { NOTE_TITLE_TAG_PRESETS } from "@/lib/trading/noteTitleTags";

/** Shared NOTE extras: title tags + optional remind-in-N-days. */
export function NoteComposerFields({
  showReminder = true,
}: {
  showReminder?: boolean;
}) {
  return (
    <div className="note-composer-extras">
      <fieldset className="note-tag-fieldset">
        <legend className="field__label">标题标签（可选）</legend>
        <div className="note-tag-row" role="group" aria-label="标题标签">
          <label className="note-tag-chip">
            <input type="radio" name="titleTag" value="" defaultChecked />
            <span>无</span>
          </label>
          {NOTE_TITLE_TAG_PRESETS.map((tag) => (
            <label key={tag} className="note-tag-chip">
              <input type="radio" name="titleTag" value={tag} />
              <span>{tag}</span>
            </label>
          ))}
        </div>
        <label className="field" style={{ marginTop: "0.55rem", marginBottom: 0 }}>
          <span className="field__label">自定义短标题</span>
          <input
            type="text"
            name="titleTagCustom"
            className="field__control"
            maxLength={20}
            placeholder="覆盖上方标签，最多 20 字"
          />
        </label>
      </fieldset>

      {showReminder ? (
        <label className="field">
          <span className="field__label">N 天后提醒（可选 · 写入待办）</span>
          <input
            type="number"
            name="remindInDays"
            className="field__control"
            min={1}
            max={365}
            step={1}
            placeholder="例：3"
            inputMode="numeric"
          />
        </label>
      ) : null}
    </div>
  );
}
