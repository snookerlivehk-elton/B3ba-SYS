"use client";

import { useActionState } from "react";
import {
  updateAiModelsAction,
  type SettingsActionState,
} from "@/app/actions/settings";
import type { ResolvedAiModelSlot } from "@/lib/trading/settingsAiModels";
import {
  aiModelSourceLabel,
  looksLikeTextOnlyVisionModel,
} from "@/lib/trading/settingsAiModels";

const initial: SettingsActionState = {};

export function AiModelSettingsForm({
  text,
  vision,
  keyConfigured,
  defaults,
}: {
  text: ResolvedAiModelSlot;
  vision: ResolvedAiModelSlot;
  keyConfigured: boolean;
  defaults: { text: string; vision: string };
}) {
  const [state, formAction, pending] = useActionState(
    updateAiModelsAction,
    initial,
  );
  const visionLooksTextOnly = looksLikeTextOnlyVisionModel(vision.model);

  return (
    <form action={formAction} className="settings-ai-form">
      <p className="muted" style={{ marginBottom: "0.75rem" }}>
        OpenRouter 模型槽（SYS_ADMIN）。API Key 只放伺服器环境变数，不在此设定。
      </p>

      <p
        className={
          keyConfigured
            ? "settings-ai-form__key settings-ai-form__key--ok"
            : "settings-ai-form__key settings-ai-form__key--warn"
        }
      >
        API Key：{keyConfigured ? "已配置（伺服器）" : "未配置（AI 将降级）"}
      </p>

      <label className="field">
        <span className="field__label">文字模型</span>
        <span className="field__hint">
          校对／SPEC 结构化／AI 填表。留空则改用 env／内建预设（
          {defaults.text}）。
        </span>
        <input
          name="textModel"
          className="field__control"
          defaultValue={text.dbValue ?? ""}
          placeholder={defaults.text}
          autoComplete="off"
          spellCheck={false}
        />
        <span className="field__meta">
          目前生效：{text.model}（{aiModelSourceLabel(text.source)}）
        </span>
      </label>

      <label className="field">
        <span className="field__label">Vision 模型</span>
        <span className="field__hint">
          图片 OCR（须接受 image 输入）。留空则改用 env／内建预设（
          {defaults.vision}）。例：deepseek/deepseek-v4.1-flash、
          deepseek/deepseek-v4-flash-vision-exp。勿用仅文字的
          deepseek-v4-flash／deepseek-chat。
        </span>
        <input
          name="visionModel"
          className="field__control"
          defaultValue={vision.dbValue ?? ""}
          placeholder={defaults.vision}
          autoComplete="off"
          spellCheck={false}
        />
        <span className="field__meta">
          目前生效：{vision.model}（{aiModelSourceLabel(vision.source)}）
        </span>
        {visionLooksTextOnly ? (
          <p className="form-msg--error" style={{ marginTop: "0.5rem" }}>
            目前 Vision 槽「{vision.model}」疑似仅支持文字，图片／PDF OCR
            会失败。请改成可接受图片的模型，或清空改用内建预设。
          </p>
        ) : null}
      </label>

      {state.error ? <p className="form-msg--error">{state.error}</p> : null}
      {state.ok && state.message ? (
        <p className="form-msg--ok">{state.message}</p>
      ) : null}

      <div className="party-actions">
        <button type="submit" disabled={pending} className="btn-primary">
          {pending ? "储存中…" : "储存模型设定"}
        </button>
      </div>
    </form>
  );
}
