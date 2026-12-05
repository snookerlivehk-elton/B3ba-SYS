"use client";

import { useActionState } from "react";
import {
  upsertDocTemplateAction,
  type DocumentActionState,
} from "@/app/actions/documents";

const initial: DocumentActionState = {};

export function DocTemplateEditForm({
  template,
}: {
  template?: {
    id: string;
    code: string;
    nameZh: string;
    description: string | null;
    systemPrompt: string;
    outlineHint: string | null;
    sortOrder: number;
    isActive: boolean;
  } | null;
}) {
  const [state, action, pending] = useActionState(
    upsertDocTemplateAction,
    initial,
  );
  const isEdit = Boolean(template?.id);

  return (
    <form action={action} className="doc-template-form">
      {isEdit ? (
        <input type="hidden" name="templateId" value={template!.id} />
      ) : null}

      {!isEdit ? (
        <label className="field">
          <span className="field__label">代码（可选）</span>
          <input
            name="code"
            className="field__control"
            placeholder="自动生成亦可"
            autoComplete="off"
          />
        </label>
      ) : (
        <p className="muted" style={{ marginTop: 0 }}>
          代码：{template!.code}
        </p>
      )}

      <label className="field" style={{ marginTop: "0.65rem" }}>
        <span className="field__label">名称</span>
        <input
          name="nameZh"
          className="field__control"
          required
          defaultValue={template?.nameZh || ""}
        />
      </label>

      <label className="field" style={{ marginTop: "0.65rem" }}>
        <span className="field__label">简介</span>
        <input
          name="description"
          className="field__control"
          defaultValue={template?.description || ""}
        />
      </label>

      <label className="field" style={{ marginTop: "0.65rem" }}>
        <span className="field__label">生成说明（system prompt）</span>
        <textarea
          name="systemPrompt"
          className="field__control"
          rows={5}
          required
          defaultValue={template?.systemPrompt || ""}
        />
      </label>

      <label className="field" style={{ marginTop: "0.65rem" }}>
        <span className="field__label">结构提示</span>
        <textarea
          name="outlineHint"
          className="field__control"
          rows={2}
          defaultValue={template?.outlineHint || ""}
        />
      </label>

      <label className="field" style={{ marginTop: "0.65rem" }}>
        <span className="field__label">排序</span>
        <input
          name="sortOrder"
          type="number"
          className="field__control"
          defaultValue={template?.sortOrder ?? 100}
        />
      </label>

      <label
        className="field"
        style={{
          marginTop: "0.65rem",
          display: "flex",
          alignItems: "center",
          gap: "0.5rem",
        }}
      >
        <input type="hidden" name="isActive" value="false" />
        <input
          type="checkbox"
          name="isActive"
          value="true"
          defaultChecked={template?.isActive ?? true}
        />
        <span>启用</span>
      </label>

      {state.error ? (
        <p className="form-msg--error" role="alert">
          {state.error}
        </p>
      ) : null}
      {state.message ? (
        <p className="muted" role="status">
          {state.message}
        </p>
      ) : null}

      <button
        type="submit"
        className="btn-primary"
        style={{ marginTop: "0.85rem" }}
        disabled={pending}
      >
        {pending ? "保存中…" : isEdit ? "更新范本" : "新增范本"}
      </button>
    </form>
  );
}
