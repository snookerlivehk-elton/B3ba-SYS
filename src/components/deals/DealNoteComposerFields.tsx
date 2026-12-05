"use client";

import { DEAL_NOTE_TITLE_TAG_PRESETS } from "@/lib/trading/dealLabels";

/** Deal NOTE extras: 货方预备中／买方预备中／跟进 + optional sync. */
export function DealNoteComposerFields({
  showSync = true,
}: {
  showSync?: boolean;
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
          {DEAL_NOTE_TITLE_TAG_PRESETS.map((tag) => (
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

      {showSync ? (
        <label className="field field--check">
          <input type="checkbox" name="syncToLinked" defaultChecked />
          <span className="field__label">同步到关联货／本客源</span>
        </label>
      ) : null}
    </div>
  );
}
