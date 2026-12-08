"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { DocVersionKind } from "@prisma/client";
import { requireTradingContext } from "@/lib/auth/require";
import {
  assertCanEdit,
  PermissionError,
} from "@/lib/trading/permissions";
import { prisma } from "@/lib/db";
import {
  generateDocumentDraft,
  reviseDocumentDraft,
} from "@/lib/ai/docGen";
import { buildDocGenPdf } from "@/lib/pdf/docGenPdf";
import {
  buildDocGenDocx,
  buildDocGenDocxFileName,
} from "@/lib/docx/docGenDocx";
import { buildDocGenStorageKey, getObjectStorage } from "@/lib/oss";
import { getOcrProvider } from "@/lib/ocr";
import {
  decodeIntakeOcrImages,
  type IntakeOcrImageInput,
} from "@/lib/ocr/intakeMedia";
import { suggestTitleFromBrief } from "@/lib/trading/docTemplates";
import { ensureDefaultDocTemplates } from "@/lib/trading/ensureDocTemplates";
import { loadDocLinkedSnapshot } from "@/lib/trading/docFieldSnapshot";
import {
  loadTopDocSkillExamples,
  saveDocSkillExampleFromFinal,
} from "@/lib/trading/docSkillExamples";

export type DocumentActionState = {
  ok?: boolean;
  error?: string;
  message?: string;
  draftId?: string;
  bodyText?: string;
  pdfUrl?: string;
  pdfFileName?: string;
  docxUrl?: string;
  docxFileName?: string;
  ocrText?: string;
  notes?: string[];
};

function formError(message: string): DocumentActionState {
  return { ok: false, error: message };
}

function revalidateDocPaths(draftId?: string) {
  revalidatePath("/documents");
  if (draftId) revalidatePath(`/documents/${draftId}`);
}

function revalidateDocTemplatePaths() {
  revalidatePath("/documents");
  revalidatePath("/settings/document-templates");
  revalidatePath("/documents/templates");
}

async function nextRevision(draftId: string): Promise<number> {
  const last = await prisma.docDraftVersion.findFirst({
    where: { draftId },
    orderBy: { revision: "desc" },
    select: { revision: true },
  });
  return (last?.revision ?? 0) + 1;
}

async function appendVersion(args: {
  draftId: string;
  kind: DocVersionKind;
  bodyText: string;
  instruction?: string | null;
  model?: string | null;
  meta?: object | null;
  userId: string;
}) {
  const revision = await nextRevision(args.draftId);
  return prisma.docDraftVersion.create({
    data: {
      draftId: args.draftId,
      revision,
      kind: args.kind,
      bodyText: args.bodyText,
      instruction: args.instruction ?? null,
      model: args.model ?? null,
      meta: args.meta ?? undefined,
      createdById: args.userId,
    },
  });
}

/** Ephemeral Vision OCR for document brief (reuses intake image caps). */
export async function ocrDocumentMediaAction(args: {
  images: IntakeOcrImageInput[];
}): Promise<DocumentActionState> {
  await requireTradingContext();

  const decoded = decodeIntakeOcrImages(args.images || []);
  if (!decoded.ok) {
    return formError(decoded.error || "无法读取图片");
  }

  if (
    !process.env.OPENROUTER_API_KEY?.trim() ||
    process.env.AI_OCR_ASSIST_ENABLED === "false"
  ) {
    return {
      ok: false,
      error: "未配置 OpenRouter：无法图片 OCR，请手动粘贴说明文字",
      notes: decoded.notes,
    };
  }

  const ocr = await getOcrProvider().extract({
    purpose: "document",
    images: decoded.images,
  });

  if (!ocr.text.trim()) {
    return {
      ok: false,
      error: ocr.note || "未能识别文字：请换更清晰的图片／PDF，或手动粘贴",
      notes: [...decoded.notes, ...(ocr.note ? [ocr.note] : [])],
    };
  }

  return {
    ok: true,
    ocrText: ocr.text,
    message: ocr.degraded ? "OCR 已降级，请核对文字" : "OCR 完成",
    notes: [...decoded.notes, ...(ocr.note ? [ocr.note] : [])],
  };
}

/** Create draft + generate initial body. */
export async function createAndGenerateDocumentAction(
  _prev: DocumentActionState,
  formData: FormData,
): Promise<DocumentActionState> {
  const ctx = await requireTradingContext();
  try {
    assertCanEdit(ctx);
  } catch (e) {
    if (e instanceof PermissionError) return formError(e.message);
    throw e;
  }

  await ensureDefaultDocTemplates();

  const templateId = String(formData.get("templateId") || "").trim();
  const briefText = String(formData.get("briefText") || "");
  const ocrText = String(formData.get("ocrText") || "").trim() || null;
  const titleRaw = String(formData.get("title") || "").trim();
  const supplyOfferId =
    String(formData.get("supplyOfferId") || "").trim() || null;
  const customerLeadId =
    String(formData.get("customerLeadId") || "").trim() || null;

  if (!templateId) return formError("请选择文件种类");

  const linked = await loadDocLinkedSnapshot({
    supplyOfferId,
    customerLeadId,
  });
  if (!linked.ok) return formError(linked.error);

  const linkedSnapshot = linked.snapshot.text.trim() || null;
  if (!briefText.trim() && !ocrText && !linkedSnapshot) {
    return formError("请填写说明、选择货源／客源，或先完成 OCR");
  }

  const template = await prisma.docTemplate.findFirst({
    where: { id: templateId, isActive: true },
  });
  if (!template) return formError("范本不存在或已停用");

  const titleHintParts = [
    briefText.trim(),
    linked.snapshot.supplyLabel,
    linked.snapshot.customerLabel,
    ocrText || "",
  ].filter(Boolean);
  const title =
    titleRaw ||
    suggestTitleFromBrief(template.nameZh, titleHintParts.join(" · ") || "");

  const fewShotExamples = await loadTopDocSkillExamples(template.id);

  const gen = await generateDocumentDraft({
    systemPrompt: template.systemPrompt,
    templateName: template.nameZh,
    briefText,
    ocrText,
    outlineHint: template.outlineHint,
    linkedSnapshot,
    fewShotExamples,
  });

  if (!gen.text.trim()) {
    return formError(gen.notes.join("；") || "生成失败");
  }

  const draft = await prisma.$transaction(async (tx) => {
    const created = await tx.docDraft.create({
      data: {
        templateId: template.id,
        title,
        status: "DRAFT",
        briefText,
        ocrText,
        supplyOfferId: linked.snapshot.supplyOfferId,
        customerLeadId: linked.snapshot.customerLeadId,
        linkedSnapshot,
        bodyText: gen.text,
        createdByUserId: ctx.userId,
      },
    });
    await tx.docDraftVersion.create({
      data: {
        draftId: created.id,
        revision: 1,
        kind: "INITIAL",
        bodyText: gen.text,
        model: gen.model,
        meta: {
          skipped: gen.skipped,
          skipReason: gen.skipReason,
          notes: gen.notes,
          supplyOfferId: linked.snapshot.supplyOfferId,
          customerLeadId: linked.snapshot.customerLeadId,
          hasLinkedSnapshot: Boolean(linkedSnapshot),
          fewShotCount: fewShotExamples.length,
          fewShotIds: fewShotExamples.map((ex) => ex.id),
        },
        createdById: ctx.userId,
      },
    });
    return created;
  });

  revalidateDocPaths(draft.id);
  redirect(`/documents/${draft.id}`);
}

export async function reviseDocumentAction(
  _prev: DocumentActionState,
  formData: FormData,
): Promise<DocumentActionState> {
  const ctx = await requireTradingContext();
  try {
    assertCanEdit(ctx);
  } catch (e) {
    if (e instanceof PermissionError) return formError(e.message);
    throw e;
  }

  const draftId = String(formData.get("draftId") || "").trim();
  const instruction = String(formData.get("instruction") || "").trim();
  if (!draftId) return formError("缺少草稿");
  if (!instruction) return formError("请填写改稿说明");

  const draft = await prisma.docDraft.findUnique({
    where: { id: draftId },
    include: { template: true },
  });
  if (!draft) return formError("草稿不存在");
  if (draft.status === "FINAL") return formError("已定稿，无法再改（请新建）");

  const result = await reviseDocumentDraft({
    systemPrompt: draft.template.systemPrompt,
    templateName: draft.template.nameZh,
    currentText: draft.bodyText,
    instruction,
  });

  if (!result.text.trim()) {
    return formError(result.notes.join("；") || "改稿失败");
  }

  await prisma.$transaction(async (tx) => {
    await tx.docDraft.update({
      where: { id: draft.id },
      data: { bodyText: result.text },
    });
    const revision = await nextRevision(draft.id);
    await tx.docDraftVersion.create({
      data: {
        draftId: draft.id,
        revision,
        kind: "REVISION",
        bodyText: result.text,
        instruction,
        model: result.model,
        meta: {
          skipped: result.skipped,
          skipReason: result.skipReason,
          notes: result.notes,
        },
        createdById: ctx.userId,
      },
    });
  });

  revalidateDocPaths(draft.id);
  return {
    ok: true,
    draftId: draft.id,
    bodyText: result.text,
    message: result.skipped
      ? result.notes[0] || "已改稿（降级）"
      : "改稿完成",
    notes: result.notes,
  };
}

export async function saveDocumentBodyAction(
  _prev: DocumentActionState,
  formData: FormData,
): Promise<DocumentActionState> {
  const ctx = await requireTradingContext();
  try {
    assertCanEdit(ctx);
  } catch (e) {
    if (e instanceof PermissionError) return formError(e.message);
    throw e;
  }

  const draftId = String(formData.get("draftId") || "").trim();
  const bodyText = String(formData.get("bodyText") || "");
  if (!draftId) return formError("缺少草稿");
  if (!bodyText.trim()) return formError("正文不能为空");

  const draft = await prisma.docDraft.findUnique({ where: { id: draftId } });
  if (!draft) return formError("草稿不存在");
  if (draft.status === "FINAL") return formError("已定稿，无法手改");

  await prisma.$transaction(async (tx) => {
    await tx.docDraft.update({
      where: { id: draft.id },
      data: { bodyText },
    });
    await appendVersion({
      draftId: draft.id,
      kind: "MANUAL",
      bodyText,
      userId: ctx.userId,
      meta: { source: "manual_edit" },
    });
  });

  revalidateDocPaths(draft.id);
  return { ok: true, draftId: draft.id, bodyText, message: "已保存手改" };
}

export async function finalizeDocumentAction(
  _prev: DocumentActionState,
  formData: FormData,
): Promise<DocumentActionState> {
  const ctx = await requireTradingContext();
  try {
    assertCanEdit(ctx);
  } catch (e) {
    if (e instanceof PermissionError) return formError(e.message);
    throw e;
  }

  const draftId = String(formData.get("draftId") || "").trim();
  const bodyTextRaw = String(formData.get("bodyText") || "");
  if (!draftId) return formError("缺少草稿");

  const draft = await prisma.docDraft.findUnique({ where: { id: draftId } });
  if (!draft) return formError("草稿不存在");

  const bodyText =
    bodyTextRaw.trim() ||
    draft.finalBodyText ||
    draft.bodyText;
  if (!bodyText.trim()) return formError("正文为空，无法定稿");

  if (draft.status === "FINAL") {
    // Ensure skill library has a row (e.g. drafts finalized before P3)
    try {
      await saveDocSkillExampleFromFinal({
        templateId: draft.templateId,
        draftId: draft.id,
        title: draft.title,
        briefText: draft.briefText,
        bodyText,
      });
    } catch {
      /* soft: already final */
    }
    return { ok: true, draftId, bodyText, message: "已经是定稿" };
  }

  let skillCreated = false;
  await prisma.$transaction(async (tx) => {
    await tx.docDraft.update({
      where: { id: draft.id },
      data: {
        status: "FINAL",
        bodyText,
        finalBodyText: bodyText,
        finalizedAt: new Date(),
      },
    });
    const revision = await nextRevision(draft.id);
    await tx.docDraftVersion.create({
      data: {
        draftId: draft.id,
        revision,
        kind: "FINAL",
        bodyText,
        createdById: ctx.userId,
        meta: { finalized: true, skillLibrary: true },
      },
    });
    const skill = await saveDocSkillExampleFromFinal(
      {
        templateId: draft.templateId,
        draftId: draft.id,
        title: draft.title,
        briefText: draft.briefText,
        bodyText,
      },
      tx,
    );
    skillCreated = skill.created;
  });

  revalidateDocPaths(draft.id);
  return {
    ok: true,
    draftId,
    bodyText,
    message: skillCreated ? "已定稿；已写入技能样例" : "已定稿；已更新技能样例",
  };
}

export async function exportDocumentPdfAction(
  _prev: DocumentActionState,
  formData: FormData,
): Promise<DocumentActionState> {
  await requireTradingContext();
  const draftId = String(formData.get("draftId") || "").trim();
  if (!draftId) return formError("缺少草稿");

  const draft = await prisma.docDraft.findUnique({
    where: { id: draftId },
    include: { template: { select: { nameZh: true } } },
  });
  if (!draft) return formError("草稿不存在");

  const body =
    draft.status === "FINAL"
      ? draft.finalBodyText || draft.bodyText
      : draft.bodyText;
  if (!body.trim()) return formError("正文为空，无法导出 PDF");

  const title = draft.title || draft.template.nameZh;
  const fileName = `${title.replace(/[^\w.\-()\u4e00-\u9fff]+/g, "_").slice(0, 80)}.pdf`;

  let pdfBytes: Buffer;
  try {
    pdfBytes = await buildDocGenPdf({
      title,
      templateName: draft.template.nameZh,
      bodyText: body,
    });
  } catch (e) {
    return formError(
      e instanceof Error ? e.message : "PDF 生成失败（检查中文字体）",
    );
  }

  const key = buildDocGenStorageKey({ draftId: draft.id, fileName });
  let uploaded: { key: string; url: string };
  try {
    uploaded = await getObjectStorage().upload({
      key,
      body: pdfBytes,
      contentType: "application/pdf",
    });
  } catch (e) {
    return formError(
      e instanceof Error
        ? `PDF 已生成但存储失败：${e.message}`
        : "PDF 已生成但存储失败（OSS／本地 uploads）",
    );
  }

  try {
    await prisma.docDraft.update({
      where: { id: draft.id },
      data: {
        pdfStorageKey: uploaded.key,
        pdfFileUrl: uploaded.url,
        pdfFileName: fileName,
        pdfSizeBytes: pdfBytes.byteLength,
        pdfGeneratedAt: new Date(),
      },
    });
  } catch (e) {
    return formError(
      e instanceof Error
        ? `PDF 已存档但写入草稿失败：${e.message}`
        : "PDF 已存档但写入草稿失败",
    );
  }

  revalidateDocPaths(draft.id);
  return {
    ok: true,
    draftId: draft.id,
    pdfUrl: uploaded.url,
    pdfFileName: fileName,
    message: "PDF 已生成，可下载或预览",
  };
}

export async function exportDocumentDocxAction(
  _prev: DocumentActionState,
  formData: FormData,
): Promise<DocumentActionState> {
  await requireTradingContext();
  const draftId = String(formData.get("draftId") || "").trim();
  if (!draftId) return formError("缺少草稿");

  const draft = await prisma.docDraft.findUnique({
    where: { id: draftId },
    include: { template: { select: { nameZh: true } } },
  });
  if (!draft) return formError("草稿不存在");

  const body =
    draft.status === "FINAL"
      ? draft.finalBodyText || draft.bodyText
      : draft.bodyText;
  if (!body.trim()) return formError("正文为空，无法导出 Word");

  const title = draft.title || draft.template.nameZh;
  const fileName = buildDocGenDocxFileName(title);

  let docxBytes: Buffer;
  try {
    docxBytes = await buildDocGenDocx({
      title,
      templateName: draft.template.nameZh,
      bodyText: body,
    });
  } catch (e) {
    return formError(
      e instanceof Error ? e.message : "Word 生成失败",
    );
  }

  const key = buildDocGenStorageKey({ draftId: draft.id, fileName });
  const uploaded = await getObjectStorage().upload({
    key,
    body: docxBytes,
    contentType:
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  });

  await prisma.docDraft.update({
    where: { id: draft.id },
    data: {
      docxStorageKey: uploaded.key,
      docxFileUrl: uploaded.url,
      docxFileName: fileName,
      docxSizeBytes: docxBytes.byteLength,
      docxGeneratedAt: new Date(),
    },
  });

  revalidateDocPaths(draft.id);
  return {
    ok: true,
    draftId: draft.id,
    docxUrl: uploaded.url,
    docxFileName: fileName,
    message: "Word（.docx）已生成",
  };
}

export async function upsertDocTemplateAction(
  _prev: DocumentActionState,
  formData: FormData,
): Promise<DocumentActionState> {
  const ctx = await requireTradingContext();
  try {
    assertCanEdit(ctx);
  } catch (e) {
    if (e instanceof PermissionError) return formError(e.message);
    throw e;
  }

  const id = String(formData.get("templateId") || "").trim() || null;
  const nameZh = String(formData.get("nameZh") || "").trim();
  const codeRaw = String(formData.get("code") || "").trim();
  const description = String(formData.get("description") || "").trim() || null;
  const systemPrompt = String(formData.get("systemPrompt") || "").trim();
  const outlineHint = String(formData.get("outlineHint") || "").trim() || null;
  const sortOrder = Number(formData.get("sortOrder") || 0) || 0;
  const isActive = formData.getAll("isActive").map(String).includes("true");

  if (!nameZh) return formError("请填写种类名称");
  if (!systemPrompt) return formError("请填写生成说明（system prompt）");

  if (id) {
    const existing = await prisma.docTemplate.findUnique({ where: { id } });
    if (!existing) return formError("范本不存在");
    await prisma.docTemplate.update({
      where: { id },
      data: {
        nameZh,
        description,
        systemPrompt,
        outlineHint,
        sortOrder,
        isActive,
        updatedById: ctx.userId,
      },
    });
    revalidateDocTemplatePaths();
    return { ok: true, message: "范本已更新" };
  }

  const code =
    codeRaw ||
    `custom_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const clash = await prisma.docTemplate.findUnique({ where: { code } });
  if (clash) return formError("代码已存在，请换一个");

  await prisma.docTemplate.create({
    data: {
      code,
      nameZh,
      description,
      systemPrompt,
      outlineHint,
      sortOrder,
      isActive,
      updatedById: ctx.userId,
    },
  });
  revalidateDocTemplatePaths();
  return { ok: true, message: "范本已新增" };
}
