"use client";

import { useActionState, useCallback, useRef, useState, useTransition } from "react";
import {
  createAndGenerateDocumentAction,
  ocrDocumentMediaAction,
  type DocumentActionState,
} from "@/app/actions/documents";
import {
  searchDealCustomersAction,
  searchDealSuppliesAction,
} from "@/app/actions/dealSearch";
import { prepareIntakeOcrFiles } from "@/lib/ocr/prepareIntakeOcrFiles";
import { mergeOcrIntoPaste } from "@/lib/ocr/intakeMedia";
import { DocLinkKeywordPicker } from "./DocLinkKeywordPicker";

type TemplateOption = {
  id: string;
  nameZh: string;
  description: string | null;
  outlineHint: string | null;
};

const initial: DocumentActionState = {};

export function DocumentCreateForm({
  templates,
  canEdit,
}: {
  templates: TemplateOption[];
  canEdit: boolean;
}) {
  const [state, formAction, pending] = useActionState(
    createAndGenerateDocumentAction,
    initial,
  );
  const [ocrText, setOcrText] = useState("");
  const [briefText, setBriefText] = useState("");
  const [ocrNote, setOcrNote] = useState<string | null>(null);
  const [templateId, setTemplateId] = useState(templates[0]?.id || "");
  const [ocrPending, startOcr] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);

  const searchSupplies = useCallback(
    (query: string) => searchDealSuppliesAction(query),
    [],
  );
  const searchCustomers = useCallback(
    (query: string) => searchDealCustomersAction(query),
    [],
  );

  const selected =
    templates.find((t) => t.id === templateId) || templates[0] || null;

  function runOcr() {
    const files = fileRef.current?.files;
    if (!files?.length) {
      setOcrNote("请先选择图片或 PDF");
      return;
    }
    startOcr(async () => {
      setOcrNote(null);
      try {
        const prepared = await prepareIntakeOcrFiles(Array.from(files));
        if (!prepared.images.length) {
          setOcrNote(prepared.notes.join("；") || "无法处理档案");
          return;
        }
        const result = await ocrDocumentMediaAction({ images: prepared.images });
        if (!result.ok || !result.ocrText) {
          setOcrNote(result.error || "OCR 失败");
          return;
        }
        setOcrText(result.ocrText);
        setBriefText((prev) => mergeOcrIntoPaste(prev, result.ocrText!));
        setOcrNote(
          [result.message, ...prepared.notes, ...(result.notes || [])]
            .filter(Boolean)
            .join(" · ") || "OCR 完成",
        );
        if (fileRef.current) fileRef.current.value = "";
      } catch (err) {
        setOcrNote(err instanceof Error ? err.message : "OCR 失败");
      }
    });
  }

  if (!templates.length) {
    return (
      <p className="muted">尚无范本。请先到「范本」页新增或等待 seed。</p>
    );
  }

  if (!canEdit) {
    return <p className="muted">唯读帐号无法生成文件。</p>;
  }

  return (
    <form action={formAction} className="doc-gen-form">
      <label className="field">
        <span className="field__label">文件种类</span>
        <select
          name="templateId"
          value={templateId}
          onChange={(e) => setTemplateId(e.target.value)}
          required
          className="field__control"
        >
          {templates.map((t) => (
            <option key={t.id} value={t.id}>
              {t.nameZh}
            </option>
          ))}
        </select>
      </label>

      {selected?.description || selected?.outlineHint ? (
        <p className="muted" style={{ margin: "0.35rem 0 0" }}>
          {[selected.description, selected.outlineHint]
            .filter(Boolean)
            .join(" · ")}
        </p>
      ) : null}

      <label className="field" style={{ marginTop: "0.85rem" }}>
        <span className="field__label">标题（可选）</span>
        <input
          name="title"
          type="text"
          className="field__control"
          placeholder="空白则自动生成"
          autoComplete="off"
        />
      </label>

      <div style={{ marginTop: "0.85rem" }}>
        <DocLinkKeywordPicker
          name="supplyOfferId"
          label="关联货源（可选）"
          search={searchSupplies}
          placeholder="关键字搜索货源标题／品牌／型号／Party…"
          emptyHint="可选。选定后货源字段（Party／套餐／地点／价格／付款／备注等）会注入初稿提示。"
        />
      </div>

      <div style={{ marginTop: "0.65rem" }}>
        <DocLinkKeywordPicker
          name="customerLeadId"
          label="关联客源（可选）"
          search={searchCustomers}
          placeholder="关键字搜索客源标题／公司／Party…"
          emptyHint="可选。选定后客源字段会注入初稿提示。"
        />
      </div>

      <label className="field" style={{ marginTop: "0.85rem" }}>
        <span className="field__label">说明／brief</span>
        <textarea
          name="briefText"
          className="field__control"
          rows={6}
          value={briefText}
          onChange={(e) => setBriefText(e.target.value)}
          placeholder="粘贴需求、规格、对象、语气等（可只选货／客）"
        />
      </label>

      <div className="field" style={{ marginTop: "0.85rem" }}>
        <span className="field__label">可选：图片／PDF OCR（Vision）</span>
        <input
          ref={fileRef}
          type="file"
          accept="image/*,application/pdf"
          multiple
          className="field__control"
        />
        <button
          type="button"
          className="btn-secondary"
          style={{ marginTop: "0.5rem" }}
          disabled={ocrPending}
          onClick={runOcr}
        >
          {ocrPending ? "识别中…" : "识别并并入说明"}
        </button>
        {ocrNote ? (
          <p className="muted" style={{ margin: "0.4rem 0 0" }}>
            {ocrNote}
          </p>
        ) : null}
      </div>

      <input type="hidden" name="ocrText" value={ocrText} />

      {state.error ? (
        <p className="form-msg--error" role="alert">
          {state.error}
        </p>
      ) : null}

      <button
        type="submit"
        className="btn-primary"
        style={{ marginTop: "1rem" }}
        disabled={pending}
      >
        {pending ? "生成中…" : "生成初稿"}
      </button>
    </form>
  );
}
