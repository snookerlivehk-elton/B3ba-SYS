"use server";

import { revalidatePath } from "next/cache";
import type { AttachmentKind, ContractTextRole, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { requireTradingContext } from "@/lib/auth/require";
import {
  PermissionError,
  assertCanEdit,
} from "@/lib/trading/permissions";
import { appendUpdateLog } from "@/lib/trading/appendUpdateLog";
import {
  planAttachmentDeleteLog,
  planAttachmentRenameLog,
  planAttachmentUploadLog,
  planContractCompareLog,
  planContractTextConfirmLog,
  planContractTextDeleteLog,
  planSpecPdfExportLog,
  planSpecTextConfirmLog,
  planSpecTextDeleteLog,
} from "@/lib/trading/updateLog";
import {
  ATTACHMENT_KIND_LABELS,
  CONTRACT_TEXT_ROLE_LABELS,
  MAX_ATTACHMENT_BYTES,
  resolveAllowedAttachmentMime,
  parseAttachmentKind,
  parseContractTextRole,
  parseSubjectType,
  type ContractSubjectType,
} from "@/lib/trading/attachments";
import {
  formatCascadeDeleteSuffix,
  type AttachmentCascadeSummary,
} from "@/lib/trading/attachmentCascade";
import {
  attachmentDisplayLabel,
  formatSpecBomRowsJson,
  parseSpecBomRows,
  parseSpecBomRowsInput,
  type SpecBomRow,
} from "@/lib/trading/specBom";
import { buildStorageKey, getObjectStorage } from "@/lib/oss";
import { LocalObjectStorage } from "@/lib/oss/local";
import { getOcrProvider } from "@/lib/ocr";
import {
  emptyOcrDraftMessage,
  validateOcrPipelineInput,
} from "@/lib/ocr/pipelineInput";
import { validateDualCompareInput } from "@/lib/ocr/dualCompareInput";
import {
  decodeIntakeOcrImages,
  type IntakeOcrImageInput,
} from "@/lib/ocr/intakeMedia";
import { proofreadContractText } from "@/lib/ai/proofread";
import { extractSpecBom } from "@/lib/ai/specExtract";
import { summarizeContractDiff } from "@/lib/ai/contractDiffSummary";
import { summarizeDiff } from "@/lib/trading/textDiff";
import type { DiffExplanation } from "@/lib/trading/contractDiffExplain";

export type DualComparePreview = {
  originalText: string;
  signedText: string;
  originalOcrRaw: string | null;
  signedOcrRaw: string | null;
  originalAttachmentId: string | null;
  signedAttachmentId: string | null;
  originalMetaJson: string;
  signedMetaJson: string;
  explanation: DiffExplanation;
  diff: {
    addedLines: number;
    deletedLines: number;
    hasChanges: boolean;
    chunks: Array<{ op: "equal" | "add" | "del"; text: string }>;
  };
};

export type AttachmentActionState = {
  error?: string;
  ok?: boolean;
  message?: string;
  draftId?: string;
  draftBody?: string;
  draftRowsJson?: string;
  pdfUrl?: string;
  pdfFileName?: string;
  diff?: {
    addedLines: number;
    deletedLines: number;
    hasChanges: boolean;
    chunks: Array<{ op: "equal" | "add" | "del"; text: string }>;
    explanation?: DiffExplanation;
  };
  explanation?: DiffExplanation;
  /** P2 dual-file compare: soft preview before confirm/persist */
  dualPreview?: DualComparePreview;
};

function actorDisplayName(ctx: { name: string | null; email: string }): string {
  return ctx.name?.trim() || ctx.email;
}

function formError(message: string): AttachmentActionState {
  return { error: message };
}

function detailPath(subjectType: ContractSubjectType, id: string): string {
  return subjectType === "SUPPLY_OFFER" ? `/supplies/${id}` : `/customers/${id}`;
}

function revalidateSubjectPaths(
  subjectType: ContractSubjectType,
  id: string,
): void {
  const base = detailPath(subjectType, id);
  revalidatePath(base);
  revalidatePath(`${base}/attachments`);
  revalidatePath(`${base}/timeline`);
}

async function assertSubjectExists(
  subjectType: ContractSubjectType,
  subjectId: string,
): Promise<boolean> {
  if (subjectType === "SUPPLY_OFFER") {
    const row = await prisma.supplyOffer.findUnique({
      where: { id: subjectId },
      select: { id: true },
    });
    return Boolean(row);
  }
  const row = await prisma.customerLead.findUnique({
    where: { id: subjectId },
    select: { id: true },
  });
  return Boolean(row);
}

export async function uploadAttachmentAction(
  _prev: AttachmentActionState,
  formData: FormData,
): Promise<AttachmentActionState> {
  const ctx = await requireTradingContext();
  try {
    assertCanEdit(ctx);
  } catch (e) {
    if (e instanceof PermissionError) return formError(e.message);
    throw e;
  }

  const subjectType = parseSubjectType(formData.get("subjectType"));
  const subjectId = String(formData.get("subjectId") || "").trim();
  const kind = parseAttachmentKind(formData.get("kind")) || "OTHER";
  const displayTitleRaw = String(formData.get("displayTitle") || "").trim();
  const displayTitle = displayTitleRaw || null;
  const file = formData.get("file");

  if (!subjectType || !subjectId) return formError("缺少主体");
  if (!(file instanceof File) || file.size === 0) return formError("请选择档案");
  if (file.size > MAX_ATTACHMENT_BYTES) return formError("档案过大（上限 10MB）");

  const mimeType = resolveAllowedAttachmentMime({
    mime: file.type || null,
    fileName: file.name || null,
  });
  if (!mimeType) {
    return formError("不支持的档案类型（请上传 PDF／图片／文件）");
  }

  if (!(await assertSubjectExists(subjectType, subjectId))) {
    return formError("找不到货源／客源");
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  const storage = getObjectStorage();
  const key = buildStorageKey({
    subjectType,
    subjectId,
    fileName: file.name || "upload.bin",
  });
  const uploaded = await storage.upload({
    key,
    body: bytes,
    contentType: mimeType || undefined,
  });

  const actor = actorDisplayName(ctx);
  const kindLabel = ATTACHMENT_KIND_LABELS[kind];

  const attachment = await prisma.$transaction(async (tx) => {
    const timeline = await appendUpdateLog(
      planAttachmentUploadLog({
        subjectType,
        supplyOfferId: subjectType === "SUPPLY_OFFER" ? subjectId : undefined,
        customerLeadId: subjectType === "CUSTOMER_LEAD" ? subjectId : undefined,
        actorUserId: ctx.userId,
        actorDisplayName: actor,
        fileName: file.name,
        kindLabel,
        attachmentId: "pending",
      }),
      tx,
    );

    const row = await tx.tradingAttachment.create({
      data: {
        timelineId: timeline.id,
        supplyOfferId: subjectType === "SUPPLY_OFFER" ? subjectId : null,
        customerLeadId: subjectType === "CUSTOMER_LEAD" ? subjectId : null,
        kind,
        displayTitle,
        storageKey: uploaded.key,
        fileUrl: uploaded.url,
        fileName: file.name || "upload.bin",
        mimeType,
        sizeBytes: file.size,
        uploadedById: ctx.userId,
      },
    });

    // Patch timeline diff with real attachment id
    await tx.tradingTimelineEntry.update({
      where: { id: timeline.id },
      data: {
        diff: {
          action: "upload",
          attachmentId: row.id,
          fileName: row.fileName,
          kindLabel,
          displayTitle,
          changedBy: actor,
        },
      },
    });

    return row;
  });

  revalidateSubjectPaths(subjectType, subjectId);
  const label = attachmentDisplayLabel({
    displayTitle: attachment.displayTitle,
    fileName: attachment.fileName,
  });
  return {
    ok: true,
    message: `已上传「${label}」（${kindLabel}）`,
  };
}

export async function renameAttachmentAction(
  _prev: AttachmentActionState,
  formData: FormData,
): Promise<AttachmentActionState> {
  const ctx = await requireTradingContext();
  try {
    assertCanEdit(ctx);
  } catch (e) {
    if (e instanceof PermissionError) return formError(e.message);
    throw e;
  }

  const attachmentId = String(formData.get("attachmentId") || "").trim();
  const displayTitleRaw = String(formData.get("displayTitle") || "").trim();
  const displayTitle = displayTitleRaw || null;
  if (!attachmentId) return formError("缺少附件");

  const row = await prisma.tradingAttachment.findUnique({
    where: { id: attachmentId },
  });
  if (!row || row.deletedAt) return formError("附件不存在");

  const subjectType: ContractSubjectType | null = row.supplyOfferId
    ? "SUPPLY_OFFER"
    : row.customerLeadId
      ? "CUSTOMER_LEAD"
      : null;
  const subjectId = row.supplyOfferId || row.customerLeadId;
  if (!subjectType || !subjectId) return formError("附件未关联货源／客源");

  const fromTitle = row.displayTitle?.trim() || null;
  if (fromTitle === displayTitle) {
    return { ok: true, message: "显示名未变更" };
  }

  const actor = actorDisplayName(ctx);
  await prisma.$transaction(async (tx) => {
    await tx.tradingAttachment.update({
      where: { id: row.id },
      data: { displayTitle },
    });
    await appendUpdateLog(
      planAttachmentRenameLog({
        subjectType,
        supplyOfferId: row.supplyOfferId ?? undefined,
        customerLeadId: row.customerLeadId ?? undefined,
        actorUserId: ctx.userId,
        actorDisplayName: actor,
        fileName: row.fileName,
        attachmentId: row.id,
        fromTitle,
        toTitle: displayTitle,
      }),
      tx,
    );
  });

  revalidateSubjectPaths(subjectType, subjectId);
  return {
    ok: true,
    message: `已更新显示名「${displayTitle || row.fileName}」`,
  };
}

export async function deleteAttachmentAction(
  _prev: AttachmentActionState,
  formData: FormData,
): Promise<AttachmentActionState> {
  const ctx = await requireTradingContext();
  try {
    assertCanEdit(ctx);
  } catch (e) {
    if (e instanceof PermissionError) return formError(e.message);
    throw e;
  }

  const attachmentId = String(formData.get("attachmentId") || "").trim();
  if (!attachmentId) return formError("缺少附件");

  const row = await prisma.tradingAttachment.findUnique({
    where: { id: attachmentId },
  });
  if (!row || row.deletedAt) return formError("附件不存在");

  const subjectType: ContractSubjectType | null = row.supplyOfferId
    ? "SUPPLY_OFFER"
    : row.customerLeadId
      ? "CUSTOMER_LEAD"
      : null;
  const subjectId = row.supplyOfferId || row.customerLeadId;
  if (!subjectType || !subjectId) return formError("附件未关联货源／客源");

  const actor = actorDisplayName(ctx);
  const kindLabel = ATTACHMENT_KIND_LABELS[row.kind];

  const cascade: AttachmentCascadeSummary = await prisma.$transaction(
    async (tx) => {
      const [contractTexts, attachmentTexts] = await Promise.all([
        tx.contractTextVersion.findMany({
          where: { sourceAttachmentId: row.id },
          select: { id: true },
        }),
        tx.attachmentTextVersion.findMany({
          where: { sourceAttachmentId: row.id },
          select: { id: true, pdfStorageKey: true },
        }),
      ]);

      // Text versions have no soft-delete; hard-delete to match "remove with parent".
      // Parent TradingAttachment keeps soft-delete (deletedAt).
      if (contractTexts.length > 0) {
        await tx.contractTextVersion.deleteMany({
          where: { sourceAttachmentId: row.id },
        });
      }
      if (attachmentTexts.length > 0) {
        await tx.attachmentTextVersion.deleteMany({
          where: { sourceAttachmentId: row.id },
        });
      }

      await tx.tradingAttachment.update({
        where: { id: row.id },
        data: { deletedAt: new Date() },
      });

      const summary: AttachmentCascadeSummary = {
        contractTextCount: contractTexts.length,
        attachmentTextCount: attachmentTexts.length,
        pdfStorageKeys: attachmentTexts
          .map((t) => t.pdfStorageKey)
          .filter((k): k is string => Boolean(k)),
      };
      const cascadeSuffix = formatCascadeDeleteSuffix(summary);

      await appendUpdateLog(
        planAttachmentDeleteLog({
          subjectType,
          supplyOfferId: row.supplyOfferId ?? undefined,
          customerLeadId: row.customerLeadId ?? undefined,
          actorUserId: ctx.userId,
          actorDisplayName: actor,
          fileName: row.fileName,
          kindLabel,
          attachmentId: row.id,
          cascadedContractTexts: summary.contractTextCount,
          cascadedAttachmentTexts: summary.attachmentTextCount,
          cascadeSuffix,
        }),
        tx,
      );

      return summary;
    },
  );

  const storage = getObjectStorage();
  const blobKeys = [
    ...(row.storageKey ? [row.storageKey] : []),
    ...cascade.pdfStorageKeys,
  ];
  for (const key of blobKeys) {
    try {
      await storage.delete(key);
    } catch {
      // DB delete succeeded even if blob cleanup fails
    }
  }

  revalidateSubjectPaths(subjectType, subjectId);
  const cascadeSuffix = formatCascadeDeleteSuffix(cascade);
  return {
    ok: true,
    message: `已删除「${row.fileName}」${cascadeSuffix}`,
  };
}

/** Delete a ContractTextVersion alone (draft or confirmed). */
export async function deleteContractTextAction(
  _prev: AttachmentActionState,
  formData: FormData,
): Promise<AttachmentActionState> {
  const ctx = await requireTradingContext();
  try {
    assertCanEdit(ctx);
  } catch (e) {
    if (e instanceof PermissionError) return formError(e.message);
    throw e;
  }

  const versionId = String(formData.get("versionId") || "").trim();
  if (!versionId) return formError("缺少文字版本");

  const row = await prisma.contractTextVersion.findUnique({
    where: { id: versionId },
  });
  if (!row) return formError("文字版本不存在");

  const subjectType = row.subjectType as ContractSubjectType;
  const subjectId = row.supplyOfferId || row.customerLeadId;
  if (
    (subjectType !== "SUPPLY_OFFER" && subjectType !== "CUSTOMER_LEAD") ||
    !subjectId
  ) {
    return formError("文字未关联货源／客源");
  }

  const actor = actorDisplayName(ctx);
  const roleLabel = CONTRACT_TEXT_ROLE_LABELS[row.role];

  await prisma.$transaction(async (tx) => {
    await tx.contractTextVersion.delete({ where: { id: row.id } });
    await appendUpdateLog(
      planContractTextDeleteLog({
        subjectType,
        supplyOfferId: row.supplyOfferId ?? undefined,
        customerLeadId: row.customerLeadId ?? undefined,
        actorUserId: ctx.userId,
        actorDisplayName: actor,
        roleLabel,
        versionId: row.id,
        status: row.status,
      }),
      tx,
    );
  });

  revalidateSubjectPaths(subjectType, subjectId);
  return { ok: true, message: `已删除${roleLabel}` };
}

/** Delete an AttachmentTextVersion (SPEC／BOM extract) alone, incl. generated PDF blob. */
export async function deleteSpecTextAction(
  _prev: AttachmentActionState,
  formData: FormData,
): Promise<AttachmentActionState> {
  const ctx = await requireTradingContext();
  try {
    assertCanEdit(ctx);
  } catch (e) {
    if (e instanceof PermissionError) return formError(e.message);
    throw e;
  }

  const versionId = String(formData.get("versionId") || "").trim();
  if (!versionId) return formError("缺少规格提取");

  const row = await prisma.attachmentTextVersion.findUnique({
    where: { id: versionId },
    include: {
      sourceAttachment: {
        select: { displayTitle: true, fileName: true },
      },
    },
  });
  if (!row) return formError("规格提取不存在");

  const subjectType = row.subjectType as ContractSubjectType;
  const subjectId = row.supplyOfferId || row.customerLeadId;
  if (
    (subjectType !== "SUPPLY_OFFER" && subjectType !== "CUSTOMER_LEAD") ||
    !subjectId
  ) {
    return formError("提取未关联货源／客源");
  }

  const actor = actorDisplayName(ctx);
  const attachmentLabel = row.sourceAttachment
    ? attachmentDisplayLabel({
        displayTitle: row.sourceAttachment.displayTitle,
        fileName: row.sourceAttachment.fileName,
      })
    : "手贴规格";

  await prisma.$transaction(async (tx) => {
    await tx.attachmentTextVersion.delete({ where: { id: row.id } });
    await appendUpdateLog(
      planSpecTextDeleteLog({
        subjectType,
        supplyOfferId: row.supplyOfferId ?? undefined,
        customerLeadId: row.customerLeadId ?? undefined,
        actorUserId: ctx.userId,
        actorDisplayName: actor,
        versionId: row.id,
        status: row.status,
        attachmentLabel,
        hadPdf: Boolean(row.pdfStorageKey),
      }),
      tx,
    );
  });

  if (row.pdfStorageKey) {
    try {
      await getObjectStorage().delete(row.pdfStorageKey);
    } catch {
      // row already removed
    }
  }

  revalidateSubjectPaths(subjectType, subjectId);
  return { ok: true, message: `已删除规格提取「${attachmentLabel}」` };
}

/**
 * OCR → AI proofread → save DRAFT ContractTextVersion.
 * Never confirms; never overwrites CONFIRMED.
 */
export async function startOcrPipelineAction(
  _prev: AttachmentActionState,
  formData: FormData,
): Promise<AttachmentActionState> {
  const ctx = await requireTradingContext();
  try {
    assertCanEdit(ctx);
  } catch (e) {
    if (e instanceof PermissionError) return formError(e.message);
    throw e;
  }

  const subjectType = parseSubjectType(formData.get("subjectType"));
  const subjectId = String(formData.get("subjectId") || "").trim();
  const role = parseContractTextRole(formData.get("role"));
  const attachmentId = String(formData.get("attachmentId") || "").trim() || null;
  const pasteText = String(formData.get("pasteText") || "");

  if (!subjectType || !subjectId || !role) {
    return formError("缺少主体或文字角色");
  }
  if (!(await assertSubjectExists(subjectType, subjectId))) {
    return formError("找不到货源／客源");
  }

  const inputError = validateOcrPipelineInput({
    kind: "contract",
    pasteText,
    attachmentId,
  });
  if (inputError) return formError(inputError);

  let bytes: Buffer | null = null;
  let mimeType: string | null = null;
  let fileName: string | null = null;

  if (attachmentId) {
    const att = await prisma.tradingAttachment.findFirst({
      where: {
        id: attachmentId,
        deletedAt: null,
        ...(subjectType === "SUPPLY_OFFER"
          ? { supplyOfferId: subjectId }
          : { customerLeadId: subjectId }),
      },
    });
    if (!att) return formError("找不到附件");
    mimeType = att.mimeType;
    fileName = att.fileName;
    if (att.storageKey) {
      const storage = getObjectStorage();
      if (storage instanceof LocalObjectStorage) {
        bytes = await storage.read(att.storageKey);
      }
    }
  }

  const ocr = await getOcrProvider().extract({
    bytes,
    mimeType,
    fileName,
    hintText: pasteText,
    purpose: "contract",
  });

  const proof = await proofreadContractText({
    rawText: ocr.text || pasteText,
    roleLabel: CONTRACT_TEXT_ROLE_LABELS[role],
  });

  const draftBody = proof.text || pasteText || ocr.text || "";
  if (!draftBody.trim()) {
    return formError(
      emptyOcrDraftMessage({ kind: "contract", attachmentId }),
    );
  }

  const meta: Prisma.InputJsonValue = {
    uncertainSpans: proof.uncertainSpans,
    notes: [...(ocr.note ? [ocr.note] : []), ...proof.notes],
    ocrProvider: ocr.provider,
    ocrDegraded: ocr.degraded,
    proofreadSkipped: proof.skipped,
    proofreadSkipReason: proof.skipReason ?? null,
    model: proof.model,
  };

  const draft = await prisma.contractTextVersion.create({
    data: {
      subjectType,
      supplyOfferId: subjectType === "SUPPLY_OFFER" ? subjectId : null,
      customerLeadId: subjectType === "CUSTOMER_LEAD" ? subjectId : null,
      role,
      status: "DRAFT",
      bodyText: draftBody,
      ocrRaw: ocr.text || pasteText || null,
      aiProofreadMeta: meta,
      sourceAttachmentId: attachmentId,
      createdById: ctx.userId,
    },
  });

  revalidateSubjectPaths(subjectType, subjectId);
  return {
    ok: true,
    draftId: draft.id,
    draftBody: draft.bodyText,
    message: proof.skipped
      ? "已生成草稿（AI 校对已降级，请人工检查后确认）"
      : "已生成校对草稿，请检查不确定处后确认",
  };
}

/** Save / update a DRAFT from the editable textarea (paste path). */
export async function saveContractTextDraftAction(
  _prev: AttachmentActionState,
  formData: FormData,
): Promise<AttachmentActionState> {
  const ctx = await requireTradingContext();
  try {
    assertCanEdit(ctx);
  } catch (e) {
    if (e instanceof PermissionError) return formError(e.message);
    throw e;
  }

  const subjectType = parseSubjectType(formData.get("subjectType"));
  const subjectId = String(formData.get("subjectId") || "").trim();
  const role = parseContractTextRole(formData.get("role"));
  const draftId = String(formData.get("draftId") || "").trim() || null;
  const bodyText = String(formData.get("bodyText") || "");

  if (!subjectType || !subjectId || !role) return formError("缺少主体或角色");
  if (!bodyText.trim()) return formError("请输入合约文字");

  if (draftId) {
    const existing = await prisma.contractTextVersion.findFirst({
      where: {
        id: draftId,
        status: "DRAFT",
        role,
        ...(subjectType === "SUPPLY_OFFER"
          ? { supplyOfferId: subjectId }
          : { customerLeadId: subjectId }),
      },
    });
    if (!existing) return formError("草稿不存在");
    await prisma.contractTextVersion.update({
      where: { id: existing.id },
      data: { bodyText },
    });
    revalidateSubjectPaths(subjectType, subjectId);
    return {
      ok: true,
      draftId: existing.id,
      draftBody: bodyText,
      message: "草稿已更新",
    };
  }

  const draft = await prisma.contractTextVersion.create({
    data: {
      subjectType,
      supplyOfferId: subjectType === "SUPPLY_OFFER" ? subjectId : null,
      customerLeadId: subjectType === "CUSTOMER_LEAD" ? subjectId : null,
      role,
      status: "DRAFT",
      bodyText,
      aiProofreadMeta: { notes: ["手动贴上／编辑"], skipped: true },
      createdById: ctx.userId,
    },
  });

  revalidateSubjectPaths(subjectType, subjectId);
  return {
    ok: true,
    draftId: draft.id,
    draftBody: draft.bodyText,
    message: "草稿已保存",
  };
}

/**
 * User confirm: promote DRAFT → CONFIRMED; previous CONFIRMED → SUPERSEDED.
 * Never auto-called from OCR/AI. May create a draft from bodyText when draftId absent.
 */
export async function confirmContractTextAction(
  _prev: AttachmentActionState,
  formData: FormData,
): Promise<AttachmentActionState> {
  const ctx = await requireTradingContext();
  try {
    assertCanEdit(ctx);
  } catch (e) {
    if (e instanceof PermissionError) return formError(e.message);
    throw e;
  }

  let draftId = String(formData.get("draftId") || "").trim();
  const bodyText = String(formData.get("bodyText") || "");
  const subjectTypeIn = parseSubjectType(formData.get("subjectType"));
  const subjectIdIn = String(formData.get("subjectId") || "").trim();
  const roleIn = parseContractTextRole(formData.get("role"));

  if (!draftId) {
    if (!subjectTypeIn || !subjectIdIn || !roleIn) {
      return formError("请先保存草稿或填写主体");
    }
    if (!bodyText.trim()) return formError("确认前请填写文字");
    const created = await prisma.contractTextVersion.create({
      data: {
        subjectType: subjectTypeIn,
        supplyOfferId: subjectTypeIn === "SUPPLY_OFFER" ? subjectIdIn : null,
        customerLeadId: subjectTypeIn === "CUSTOMER_LEAD" ? subjectIdIn : null,
        role: roleIn,
        status: "DRAFT",
        bodyText,
        aiProofreadMeta: { notes: ["确认时自草稿区建立"], skipped: true },
        createdById: ctx.userId,
      },
    });
    draftId = created.id;
  }

  const draft = await prisma.contractTextVersion.findUnique({
    where: { id: draftId },
  });
  if (!draft || draft.status !== "DRAFT") return formError("草稿不存在或已确认");

  const subjectType = draft.subjectType as ContractSubjectType;
  const subjectId = draft.supplyOfferId || draft.customerLeadId;
  if (!subjectId) return formError("草稿未关联主体");

  const finalText = bodyText.trim() ? bodyText : draft.bodyText;
  if (!finalText.trim()) return formError("确认前请填写文字");

  const actor = actorDisplayName(ctx);
  const roleLabel = CONTRACT_TEXT_ROLE_LABELS[draft.role];

  const confirmed = await prisma.$transaction(async (tx) => {
    const previous = await tx.contractTextVersion.findFirst({
      where: {
        status: "CONFIRMED",
        role: draft.role,
        ...(draft.supplyOfferId
          ? { supplyOfferId: draft.supplyOfferId }
          : { customerLeadId: draft.customerLeadId! }),
      },
    });

    if (previous) {
      await tx.contractTextVersion.update({
        where: { id: previous.id },
        data: { status: "SUPERSEDED" },
      });
    }

    const row = await tx.contractTextVersion.update({
      where: { id: draft.id },
      data: {
        bodyText: finalText,
        status: "CONFIRMED",
        confirmedAt: new Date(),
        confirmedById: ctx.userId,
      },
    });

    await appendUpdateLog(
      planContractTextConfirmLog({
        subjectType,
        supplyOfferId: draft.supplyOfferId ?? undefined,
        customerLeadId: draft.customerLeadId ?? undefined,
        actorUserId: ctx.userId,
        actorDisplayName: actor,
        roleLabel,
        versionId: row.id,
        supersededId: previous?.id,
      }),
      tx,
    );

    return row;
  });

  revalidateSubjectPaths(subjectType, subjectId);
  return {
    ok: true,
    message: `已确认${roleLabel}（不会被 OCR／AI 自动覆盖）`,
    draftId: confirmed.id,
  };
}

/** Diff confirmed ORIGINAL vs SIGNED; log compare run. */
export async function runContractDiffAction(
  _prev: AttachmentActionState,
  formData: FormData,
): Promise<AttachmentActionState> {
  const ctx = await requireTradingContext();
  // Compare is read-ish but still writes an update log — require canEdit.
  try {
    assertCanEdit(ctx);
  } catch (e) {
    if (e instanceof PermissionError) return formError(e.message);
    throw e;
  }

  const subjectType = parseSubjectType(formData.get("subjectType"));
  const subjectId = String(formData.get("subjectId") || "").trim();
  if (!subjectType || !subjectId) return formError("缺少主体");

  const whereBase =
    subjectType === "SUPPLY_OFFER"
      ? { supplyOfferId: subjectId }
      : { customerLeadId: subjectId };

  const [original, signed] = await Promise.all([
    prisma.contractTextVersion.findFirst({
      where: { ...whereBase, role: "ORIGINAL" as ContractTextRole, status: "CONFIRMED" },
      orderBy: { confirmedAt: "desc" },
    }),
    prisma.contractTextVersion.findFirst({
      where: { ...whereBase, role: "SIGNED" as ContractTextRole, status: "CONFIRMED" },
      orderBy: { confirmedAt: "desc" },
    }),
  ]);

  if (!original) return formError("尚无已确认的合约原文");
  if (!signed) return formError("尚无已确认的签回文字");

  const summary = summarizeDiff(original.bodyText, signed.bodyText);
  const explanation = await summarizeContractDiff({
    original: original.bodyText,
    signed: signed.bodyText,
  });
  const actor = actorDisplayName(ctx);

  await appendUpdateLog(
    planContractCompareLog({
      subjectType,
      supplyOfferId: subjectType === "SUPPLY_OFFER" ? subjectId : undefined,
      customerLeadId: subjectType === "CUSTOMER_LEAD" ? subjectId : undefined,
      actorUserId: ctx.userId,
      actorDisplayName: actor,
      addedLines: summary.addedLines,
      deletedLines: summary.deletedLines,
      hasChanges: summary.hasChanges,
    }),
  );

  revalidateSubjectPaths(subjectType, subjectId);
  return {
    ok: true,
    message: summary.hasChanges
      ? `比对完成：新增 ${summary.addedLines} 行 · 删除 ${summary.deletedLines} 行`
      : "比对完成：无文字差异",
    explanation,
    diff: {
      addedLines: summary.addedLines,
      deletedLines: summary.deletedLines,
      hasChanges: summary.hasChanges,
      chunks: summary.chunks,
      explanation,
    },
  };
}

/**
 * Read-only clause summary for ORIGINAL vs SIGNED (AI text slot, heuristic fallback).
 * Does not write update log — usable by viewers without canEdit.
 */
export async function explainContractDiffAction(
  _prev: AttachmentActionState,
  formData: FormData,
): Promise<AttachmentActionState> {
  await requireTradingContext();

  const subjectType = parseSubjectType(formData.get("subjectType"));
  const subjectId = String(formData.get("subjectId") || "").trim();
  if (!subjectType || !subjectId) return formError("缺少主体");

  const whereBase =
    subjectType === "SUPPLY_OFFER"
      ? { supplyOfferId: subjectId }
      : { customerLeadId: subjectId };

  const [original, signed] = await Promise.all([
    prisma.contractTextVersion.findFirst({
      where: {
        ...whereBase,
        role: "ORIGINAL" as ContractTextRole,
        status: "CONFIRMED",
      },
      orderBy: { confirmedAt: "desc" },
    }),
    prisma.contractTextVersion.findFirst({
      where: {
        ...whereBase,
        role: "SIGNED" as ContractTextRole,
        status: "CONFIRMED",
      },
      orderBy: { confirmedAt: "desc" },
    }),
  ]);

  if (!original) return formError("尚无已确认的合约原文");
  if (!signed) return formError("尚无已确认的签回文字");

  const explanation = await summarizeContractDiff({
    original: original.bodyText,
    signed: signed.bodyText,
  });
  const summary = summarizeDiff(original.bodyText, signed.bodyText);

  return {
    ok: true,
    message:
      explanation.source === "ai" ? "已生成差异说明" : "已用规则生成差异说明",
    explanation,
    diff: {
      addedLines: summary.addedLines,
      deletedLines: summary.deletedLines,
      hasChanges: summary.hasChanges,
      chunks: summary.chunks,
      explanation,
    },
  };
}

type DualSideExtracted = {
  text: string;
  ocrRaw: string | null;
  attachmentId: string | null;
  meta: Prisma.InputJsonValue;
};

function formFileOrNull(raw: FormDataEntryValue | null): File | null {
  if (!(raw instanceof File) || raw.size === 0) return null;
  return raw;
}

async function persistUploadedAttachment(args: {
  subjectType: ContractSubjectType;
  subjectId: string;
  kind: AttachmentKind;
  file: File;
  bytes: Buffer;
  mimeType: string;
  userId: string;
  actor: string;
}): Promise<{ id: string }> {
  const storage = getObjectStorage();
  const key = buildStorageKey({
    subjectType: args.subjectType,
    subjectId: args.subjectId,
    fileName: args.file.name || "upload.bin",
  });
  const uploaded = await storage.upload({
    key,
    body: args.bytes,
    contentType: args.mimeType || undefined,
  });
  const kindLabel = ATTACHMENT_KIND_LABELS[args.kind];

  return prisma.$transaction(async (tx) => {
    const timeline = await appendUpdateLog(
      planAttachmentUploadLog({
        subjectType: args.subjectType,
        supplyOfferId:
          args.subjectType === "SUPPLY_OFFER" ? args.subjectId : undefined,
        customerLeadId:
          args.subjectType === "CUSTOMER_LEAD" ? args.subjectId : undefined,
        actorUserId: args.userId,
        actorDisplayName: args.actor,
        fileName: args.file.name,
        kindLabel,
        attachmentId: "pending",
      }),
      tx,
    );

    const row = await tx.tradingAttachment.create({
      data: {
        timelineId: timeline.id,
        supplyOfferId:
          args.subjectType === "SUPPLY_OFFER" ? args.subjectId : null,
        customerLeadId:
          args.subjectType === "CUSTOMER_LEAD" ? args.subjectId : null,
        kind: args.kind,
        displayTitle: null,
        storageKey: uploaded.key,
        fileUrl: uploaded.url,
        fileName: args.file.name || "upload.bin",
        mimeType: args.mimeType,
        sizeBytes: args.file.size,
        uploadedById: args.userId,
      },
    });

    await tx.tradingTimelineEntry.update({
      where: { id: timeline.id },
      data: {
        diff: {
          action: "upload",
          attachmentId: row.id,
          fileName: row.fileName,
          kindLabel,
          displayTitle: null,
          changedBy: args.actor,
          via: "dual-compare",
        },
      },
    });

    return { id: row.id };
  });
}

async function extractDualCompareSide(args: {
  role: ContractTextRole;
  subjectType: ContractSubjectType;
  subjectId: string;
  file: File | null;
  attachmentId: string | null;
  pasteText: string;
  userId: string;
  actor: string;
}): Promise<{ ok: true; value: DualSideExtracted } | { ok: false; error: string }> {
  const roleLabel = CONTRACT_TEXT_ROLE_LABELS[args.role];
  const kind: AttachmentKind =
    args.role === "ORIGINAL" ? "ORIGINAL" : "SIGNED";
  let bytes: Buffer | null = null;
  let mimeType: string | null = null;
  let fileName: string | null = null;
  let attachmentId = args.attachmentId;

  if (args.file) {
    if (args.file.size > MAX_ATTACHMENT_BYTES) {
      return { ok: false, error: `${roleLabel}档案过大（上限 10MB）` };
    }
    const resolved = resolveAllowedAttachmentMime({
      mime: args.file.type || null,
      fileName: args.file.name || null,
    });
    if (!resolved) {
      return {
        ok: false,
        error: `${roleLabel}不支持的档案类型（请上传 PDF／图片／文件）`,
      };
    }
    bytes = Buffer.from(await args.file.arrayBuffer());
    mimeType = resolved;
    fileName = args.file.name || "upload.bin";
    const saved = await persistUploadedAttachment({
      subjectType: args.subjectType,
      subjectId: args.subjectId,
      kind,
      file: args.file,
      bytes,
      mimeType: resolved,
      userId: args.userId,
      actor: args.actor,
    });
    attachmentId = saved.id;
  } else if (attachmentId) {
    const att = await prisma.tradingAttachment.findFirst({
      where: {
        id: attachmentId,
        deletedAt: null,
        ...(args.subjectType === "SUPPLY_OFFER"
          ? { supplyOfferId: args.subjectId }
          : { customerLeadId: args.subjectId }),
      },
    });
    if (!att) {
      return { ok: false, error: `找不到${roleLabel}附件` };
    }
    mimeType = att.mimeType;
    fileName = att.fileName;
    if (att.storageKey) {
      const storage = getObjectStorage();
      if (storage instanceof LocalObjectStorage) {
        bytes = await storage.read(att.storageKey);
      }
    }
  }

  const ocr = await getOcrProvider().extract({
    bytes,
    mimeType,
    fileName,
    hintText: args.pasteText,
    purpose: "contract",
  });

  const proof = await proofreadContractText({
    rawText: ocr.text || args.pasteText,
    roleLabel,
  });

  const text = proof.text || args.pasteText || ocr.text || "";
  if (!text.trim()) {
    return {
      ok: false,
      error: emptyOcrDraftMessage({
        kind: "contract",
        attachmentId: attachmentId || (args.file ? "file" : null),
        ocrNote: ocr.note,
        roleLabel,
      }),
    };
  }

  const meta: Prisma.InputJsonValue = {
    uncertainSpans: proof.uncertainSpans,
    notes: [...(ocr.note ? [ocr.note] : []), ...proof.notes],
    ocrProvider: ocr.provider,
    ocrDegraded: ocr.degraded,
    proofreadSkipped: proof.skipped,
    proofreadSkipReason: proof.skipReason ?? null,
    model: proof.model,
    via: "dual-compare",
  };

  return {
    ok: true,
    value: {
      text,
      ocrRaw: ocr.text || args.pasteText || null,
      attachmentId,
      meta,
    },
  };
}

function parseImagesJsonField(
  raw: FormDataEntryValue | null,
): { ok: true; images: IntakeOcrImageInput[] } | { ok: false; error: string } {
  const s = String(raw || "").trim();
  if (!s) return { ok: true, images: [] };
  try {
    const parsed = JSON.parse(s) as unknown;
    if (!Array.isArray(parsed)) {
      return { ok: false, error: "图片资料格式无效" };
    }
    const images: IntakeOcrImageInput[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== "object") continue;
      const row = item as { mimeType?: unknown; base64?: unknown };
      images.push({
        mimeType: String(row.mimeType || ""),
        base64: String(row.base64 || ""),
      });
    }
    return { ok: true, images };
  } catch {
    return { ok: false, error: "图片资料解析失败" };
  }
}

/**
 * Standalone dual compare (主导航「文件比對」): client-rasterized images／
 * paste → OCR／extract → P1 severity annotate preview. Not tied to a
 * supply／customer record. Does not persist attachments or ContractTextVersion.
 */
async function extractStandaloneDualCompareSide(args: {
  role: ContractTextRole;
  pasteText: string;
  images: IntakeOcrImageInput[];
  prepNotes?: string[];
}): Promise<{ ok: true; value: DualSideExtracted } | { ok: false; error: string }> {
  const roleLabel = CONTRACT_TEXT_ROLE_LABELS[args.role];
  const pasteText = args.pasteText.trim();
  const prepNotes = args.prepNotes || [];
  let ocrImages: Array<{ mimeType: string; bytes: Buffer }> = [];

  if (args.images.length > 0) {
    const decoded = decodeIntakeOcrImages(args.images);
    if (!decoded.ok) {
      return { ok: false, error: `${roleLabel}：${decoded.error}` };
    }
    ocrImages = decoded.images;
    prepNotes.push(...decoded.notes);
  }

  const hadMedia = ocrImages.length > 0 || Boolean(pasteText);
  if (!hadMedia) {
    return {
      ok: false,
      error: `请为${roleLabel}上传图片／PDF 或贴上文字`,
    };
  }

  const ocr = await getOcrProvider().extract({
    images: ocrImages,
    hintText: pasteText,
    purpose: "contract",
  });

  const proof = await proofreadContractText({
    rawText: ocr.text || pasteText,
    roleLabel,
  });

  const text = proof.text || pasteText || ocr.text || "";
  if (!text.trim()) {
    return {
      ok: false,
      error: emptyOcrDraftMessage({
        kind: "contract",
        attachmentId: ocrImages.length > 0 ? "file" : null,
        ocrNote: ocr.note,
        roleLabel,
      }),
    };
  }

  const meta: Prisma.InputJsonValue = {
    uncertainSpans: proof.uncertainSpans,
    notes: [
      ...prepNotes,
      ...(ocr.note ? [ocr.note] : []),
      ...proof.notes,
    ],
    ocrProvider: ocr.provider,
    ocrDegraded: ocr.degraded,
    proofreadSkipped: proof.skipped,
    proofreadSkipReason: proof.skipReason ?? null,
    model: proof.model,
    via: "standalone-dual-compare",
  };

  return {
    ok: true,
    value: {
      text,
      ocrRaw: ocr.text || pasteText || null,
      attachmentId: null,
      meta,
    },
  };
}

export async function standaloneDualFileContractCompareAction(
  _prev: AttachmentActionState,
  formData: FormData,
): Promise<AttachmentActionState> {
  const ctx = await requireTradingContext();
  try {
    assertCanEdit(ctx);
  } catch (e) {
    if (e instanceof PermissionError) return formError(e.message);
    throw e;
  }

  const pasteTextA = String(formData.get("pasteTextA") || "");
  const pasteTextB = String(formData.get("pasteTextB") || "");
  const imagesAParsed = parseImagesJsonField(formData.get("imagesJsonA"));
  if (!imagesAParsed.ok) return formError(`原文：${imagesAParsed.error}`);
  const imagesBParsed = parseImagesJsonField(formData.get("imagesJsonB"));
  if (!imagesBParsed.ok) return formError(`签回：${imagesBParsed.error}`);

  const inputError = validateDualCompareInput({
    mode: "standalone",
    sideA: {
      pasteText: pasteTextA,
      attachmentId: null,
      hasFile: false,
      hasImages: imagesAParsed.images.length > 0,
    },
    sideB: {
      pasteText: pasteTextB,
      attachmentId: null,
      hasFile: false,
      hasImages: imagesBParsed.images.length > 0,
    },
  });
  if (inputError) return formError(inputError);

  const sideA = await extractStandaloneDualCompareSide({
    role: "ORIGINAL",
    pasteText: pasteTextA,
    images: imagesAParsed.images,
  });
  if (!sideA.ok) return formError(sideA.error);

  const sideB = await extractStandaloneDualCompareSide({
    role: "SIGNED",
    pasteText: pasteTextB,
    images: imagesBParsed.images,
  });
  if (!sideB.ok) return formError(sideB.error);

  const originalText = sideA.value.text;
  const signedText = sideB.value.text;
  const summary = summarizeDiff(originalText, signedText);
  const explanation = await summarizeContractDiff({
    original: originalText,
    signed: signedText,
  });

  return {
    ok: true,
    message: summary.hasChanges
      ? "比对完成：冲突／差异已标注（未关联货／客纪录）"
      : "比对完成：无文字差异（未关联货／客纪录）",
    explanation,
    dualPreview: {
      originalText,
      signedText,
      originalOcrRaw: sideA.value.ocrRaw,
      signedOcrRaw: sideB.value.ocrRaw,
      originalAttachmentId: null,
      signedAttachmentId: null,
      originalMetaJson: JSON.stringify(sideA.value.meta),
      signedMetaJson: JSON.stringify(sideB.value.meta),
      explanation,
      diff: {
        addedLines: summary.addedLines,
        deletedLines: summary.deletedLines,
        hasChanges: summary.hasChanges,
        chunks: summary.chunks,
      },
    },
    diff: {
      addedLines: summary.addedLines,
      deletedLines: summary.deletedLines,
      hasChanges: summary.hasChanges,
      chunks: summary.chunks,
      explanation,
    },
  };
}

/**
 * P2: upload／pick A＋B → OCR／extract → P1 severity annotate preview.
 * Soft: does NOT write ContractTextVersion until confirmDualFileContractCompareAction.
 * New files are persisted as ORIGINAL／SIGNED attachments (data plane).
 * Kept for optional later「link result into a record」; primary UX is standalone page.
 */
export async function dualFileContractCompareAction(
  _prev: AttachmentActionState,
  formData: FormData,
): Promise<AttachmentActionState> {
  const ctx = await requireTradingContext();
  try {
    assertCanEdit(ctx);
  } catch (e) {
    if (e instanceof PermissionError) return formError(e.message);
    throw e;
  }

  const subjectType = parseSubjectType(formData.get("subjectType"));
  const subjectId = String(formData.get("subjectId") || "").trim();
  if (!subjectType || !subjectId) return formError("缺少主体");
  if (!(await assertSubjectExists(subjectType, subjectId))) {
    return formError("找不到货源／客源");
  }

  const fileA = formFileOrNull(formData.get("fileA"));
  const fileB = formFileOrNull(formData.get("fileB"));
  const attachmentIdA =
    String(formData.get("attachmentIdA") || "").trim() || null;
  const attachmentIdB =
    String(formData.get("attachmentIdB") || "").trim() || null;
  const pasteTextA = String(formData.get("pasteTextA") || "");
  const pasteTextB = String(formData.get("pasteTextB") || "");

  const inputError = validateDualCompareInput({
    sideA: {
      pasteText: pasteTextA,
      attachmentId: attachmentIdA,
      hasFile: Boolean(fileA),
    },
    sideB: {
      pasteText: pasteTextB,
      attachmentId: attachmentIdB,
      hasFile: Boolean(fileB),
    },
  });
  if (inputError) return formError(inputError);

  const actor = actorDisplayName(ctx);

  const sideA = await extractDualCompareSide({
    role: "ORIGINAL",
    subjectType,
    subjectId,
    file: fileA,
    attachmentId: attachmentIdA,
    pasteText: pasteTextA,
    userId: ctx.userId,
    actor,
  });
  if (!sideA.ok) return formError(sideA.error);

  const sideB = await extractDualCompareSide({
    role: "SIGNED",
    subjectType,
    subjectId,
    file: fileB,
    attachmentId: attachmentIdB,
    pasteText: pasteTextB,
    userId: ctx.userId,
    actor,
  });
  if (!sideB.ok) return formError(sideB.error);

  const originalText = sideA.value.text;
  const signedText = sideB.value.text;
  const summary = summarizeDiff(originalText, signedText);
  const explanation = await summarizeContractDiff({
    original: originalText,
    signed: signedText,
  });

  // Preview only — no ContractTextVersion, no compare log until user confirms write.
  if (fileA || fileB) {
    revalidateSubjectPaths(subjectType, subjectId);
  }

  return {
    ok: true,
    message: summary.hasChanges
      ? `预览比对完成：冲突／差异已标注（尚未写入确认文字）`
      : "预览比对完成：无文字差异（尚未写入确认文字）",
    explanation,
    dualPreview: {
      originalText,
      signedText,
      originalOcrRaw: sideA.value.ocrRaw,
      signedOcrRaw: sideB.value.ocrRaw,
      originalAttachmentId: sideA.value.attachmentId,
      signedAttachmentId: sideB.value.attachmentId,
      originalMetaJson: JSON.stringify(sideA.value.meta),
      signedMetaJson: JSON.stringify(sideB.value.meta),
      explanation,
      diff: {
        addedLines: summary.addedLines,
        deletedLines: summary.deletedLines,
        hasChanges: summary.hasChanges,
        chunks: summary.chunks,
      },
    },
    diff: {
      addedLines: summary.addedLines,
      deletedLines: summary.deletedLines,
      hasChanges: summary.hasChanges,
      chunks: summary.chunks,
      explanation,
    },
  };
}

/**
 * P2: after preview, user confirms → write CONFIRMED ORIGINAL＋SIGNED.
 * Honors OCR confirm lock: never auto-called from OCR／compare preview.
 */
export async function confirmDualFileContractCompareAction(
  _prev: AttachmentActionState,
  formData: FormData,
): Promise<AttachmentActionState> {
  const ctx = await requireTradingContext();
  try {
    assertCanEdit(ctx);
  } catch (e) {
    if (e instanceof PermissionError) return formError(e.message);
    throw e;
  }

  const subjectType = parseSubjectType(formData.get("subjectType"));
  const subjectId = String(formData.get("subjectId") || "").trim();
  const originalText = String(formData.get("originalText") || "");
  const signedText = String(formData.get("signedText") || "");
  const originalOcrRaw =
    String(formData.get("originalOcrRaw") || "").trim() || null;
  const signedOcrRaw =
    String(formData.get("signedOcrRaw") || "").trim() || null;
  const originalAttachmentId =
    String(formData.get("originalAttachmentId") || "").trim() || null;
  const signedAttachmentId =
    String(formData.get("signedAttachmentId") || "").trim() || null;

  let originalMeta: Prisma.InputJsonValue = {
    notes: ["双文件一键比对确认"],
    via: "dual-compare",
  };
  let signedMeta: Prisma.InputJsonValue = {
    notes: ["双文件一键比对确认"],
    via: "dual-compare",
  };
  try {
    const raw = String(formData.get("originalMetaJson") || "").trim();
    if (raw) originalMeta = JSON.parse(raw) as Prisma.InputJsonValue;
  } catch {
    // keep default
  }
  try {
    const raw = String(formData.get("signedMetaJson") || "").trim();
    if (raw) signedMeta = JSON.parse(raw) as Prisma.InputJsonValue;
  } catch {
    // keep default
  }

  if (!subjectType || !subjectId) return formError("缺少主体");
  if (!originalText.trim() || !signedText.trim()) {
    return formError("确认前缺少原文或签回文字（请先完成预览比对）");
  }
  if (!(await assertSubjectExists(subjectType, subjectId))) {
    return formError("找不到货源／客源");
  }

  const actor = actorDisplayName(ctx);
  const summary = summarizeDiff(originalText, signedText);

  await prisma.$transaction(async (tx) => {
    for (const side of [
      {
        role: "ORIGINAL" as ContractTextRole,
        bodyText: originalText,
        ocrRaw: originalOcrRaw,
        meta: originalMeta,
        sourceAttachmentId: originalAttachmentId,
      },
      {
        role: "SIGNED" as ContractTextRole,
        bodyText: signedText,
        ocrRaw: signedOcrRaw,
        meta: signedMeta,
        sourceAttachmentId: signedAttachmentId,
      },
    ]) {
      const previous = await tx.contractTextVersion.findFirst({
        where: {
          status: "CONFIRMED",
          role: side.role,
          ...(subjectType === "SUPPLY_OFFER"
            ? { supplyOfferId: subjectId }
            : { customerLeadId: subjectId }),
        },
      });
      if (previous) {
        await tx.contractTextVersion.update({
          where: { id: previous.id },
          data: { status: "SUPERSEDED" },
        });
      }

      const row = await tx.contractTextVersion.create({
        data: {
          subjectType,
          supplyOfferId: subjectType === "SUPPLY_OFFER" ? subjectId : null,
          customerLeadId: subjectType === "CUSTOMER_LEAD" ? subjectId : null,
          role: side.role,
          status: "CONFIRMED",
          bodyText: side.bodyText,
          ocrRaw: side.ocrRaw,
          aiProofreadMeta: side.meta,
          sourceAttachmentId: side.sourceAttachmentId,
          confirmedAt: new Date(),
          confirmedById: ctx.userId,
          createdById: ctx.userId,
        },
      });

      await appendUpdateLog(
        planContractTextConfirmLog({
          subjectType,
          supplyOfferId:
            subjectType === "SUPPLY_OFFER" ? subjectId : undefined,
          customerLeadId:
            subjectType === "CUSTOMER_LEAD" ? subjectId : undefined,
          actorUserId: ctx.userId,
          actorDisplayName: actor,
          roleLabel: CONTRACT_TEXT_ROLE_LABELS[side.role],
          versionId: row.id,
          supersededId: previous?.id,
        }),
        tx,
      );
    }

    await appendUpdateLog(
      planContractCompareLog({
        subjectType,
        supplyOfferId: subjectType === "SUPPLY_OFFER" ? subjectId : undefined,
        customerLeadId:
          subjectType === "CUSTOMER_LEAD" ? subjectId : undefined,
        actorUserId: ctx.userId,
        actorDisplayName: actor,
        addedLines: summary.addedLines,
        deletedLines: summary.deletedLines,
        hasChanges: summary.hasChanges,
      }),
      tx,
    );
  });

  revalidateSubjectPaths(subjectType, subjectId);
  return {
    ok: true,
    message: "已写入并确认原文与签回（不会被 OCR／AI 自动覆盖）",
  };
}

/**
 * SPEC／BOM: OCR → AI extract → DRAFT AttachmentTextVersion.
 * Never confirms; never overwrites CONFIRMED; never fills template fields.
 */
export async function startSpecOcrPipelineAction(
  _prev: AttachmentActionState,
  formData: FormData,
): Promise<AttachmentActionState> {
  const ctx = await requireTradingContext();
  try {
    assertCanEdit(ctx);
  } catch (e) {
    if (e instanceof PermissionError) return formError(e.message);
    throw e;
  }

  const subjectType = parseSubjectType(formData.get("subjectType"));
  const subjectId = String(formData.get("subjectId") || "").trim();
  const attachmentId = String(formData.get("attachmentId") || "").trim() || null;
  const pasteText = String(formData.get("pasteText") || "");

  if (!subjectType || !subjectId) return formError("缺少主体");
  if (!(await assertSubjectExists(subjectType, subjectId))) {
    return formError("找不到货源／客源");
  }

  const inputError = validateOcrPipelineInput({
    kind: "spec",
    pasteText,
    attachmentId,
  });
  if (inputError) return formError(inputError);

  let bytes: Buffer | null = null;
  let mimeType: string | null = null;
  let fileName: string | null = null;

  if (attachmentId) {
    const att = await prisma.tradingAttachment.findFirst({
      where: {
        id: attachmentId,
        deletedAt: null,
        kind: "SPEC",
        ...(subjectType === "SUPPLY_OFFER"
          ? { supplyOfferId: subjectId }
          : { customerLeadId: subjectId }),
      },
    });
    if (!att) return formError("找不到 SPEC 附件");
    mimeType = att.mimeType;
    fileName = att.fileName;
    if (att.storageKey) {
      const storage = getObjectStorage();
      if (storage instanceof LocalObjectStorage) {
        bytes = await storage.read(att.storageKey);
      }
    }
  }

  const ocr = await getOcrProvider().extract({
    bytes,
    mimeType,
    fileName,
    hintText: pasteText,
    purpose: "spec",
  });

  const extracted = await extractSpecBom({
    rawText: ocr.text || pasteText,
  });

  const draftBody = extracted.text || pasteText || ocr.text || "";
  if (!draftBody.trim() && extracted.rows.length === 0) {
    return formError(emptyOcrDraftMessage({ kind: "spec", attachmentId }));
  }

  const rows: SpecBomRow[] = extracted.rows;
  const meta: Prisma.InputJsonValue = {
    uncertainSpans: extracted.uncertainSpans,
    notes: [...(ocr.note ? [ocr.note] : []), ...extracted.notes],
    ocrProvider: ocr.provider,
    ocrDegraded: ocr.degraded,
    extractSkipped: extracted.skipped,
    extractSkipReason: extracted.skipReason ?? null,
    model: extracted.model,
  };

  const draft = await prisma.attachmentTextVersion.create({
    data: {
      subjectType,
      supplyOfferId: subjectType === "SUPPLY_OFFER" ? subjectId : null,
      customerLeadId: subjectType === "CUSTOMER_LEAD" ? subjectId : null,
      status: "DRAFT",
      bodyText: draftBody || formatSpecBomRowsJson(rows),
      structuredRows: rows,
      ocrRaw: ocr.text || pasteText || null,
      aiProofreadMeta: meta,
      sourceAttachmentId: attachmentId,
      createdById: ctx.userId,
    },
  });

  revalidateSubjectPaths(subjectType, subjectId);
  return {
    ok: true,
    draftId: draft.id,
    draftBody: draft.bodyText,
    draftRowsJson: formatSpecBomRowsJson(rows),
    message: extracted.skipped
      ? "已生成草稿（AI 提取已降级，请人工整理表列后确认）"
      : "已生成校对草稿，请检查表列后确认",
  };
}

/** Save / update a SPEC DRAFT (text + structured rows JSON). */
export async function saveSpecTextDraftAction(
  _prev: AttachmentActionState,
  formData: FormData,
): Promise<AttachmentActionState> {
  const ctx = await requireTradingContext();
  try {
    assertCanEdit(ctx);
  } catch (e) {
    if (e instanceof PermissionError) return formError(e.message);
    throw e;
  }

  const subjectType = parseSubjectType(formData.get("subjectType"));
  const subjectId = String(formData.get("subjectId") || "").trim();
  const draftId = String(formData.get("draftId") || "").trim() || null;
  const attachmentId =
    String(formData.get("attachmentId") || "").trim() || null;
  const bodyText = String(formData.get("bodyText") || "");
  const rowsParsed = parseSpecBomRowsInput(
    String(formData.get("structuredRowsJson") || ""),
  );
  if (rowsParsed.error) return formError(rowsParsed.error);

  if (!subjectType || !subjectId) return formError("缺少主体");
  if (!bodyText.trim() && rowsParsed.rows.length === 0) {
    return formError("请输入全文或结构化表列");
  }

  const rowsJson = rowsParsed.rows as Prisma.InputJsonValue;

  if (draftId) {
    const existing = await prisma.attachmentTextVersion.findFirst({
      where: {
        id: draftId,
        status: "DRAFT",
        ...(subjectType === "SUPPLY_OFFER"
          ? { supplyOfferId: subjectId }
          : { customerLeadId: subjectId }),
      },
    });
    if (!existing) return formError("草稿不存在");
    await prisma.attachmentTextVersion.update({
      where: { id: existing.id },
      data: {
        bodyText: bodyText.trim() || existing.bodyText,
        structuredRows: rowsJson,
        ...(attachmentId ? { sourceAttachmentId: attachmentId } : {}),
      },
    });
    revalidateSubjectPaths(subjectType, subjectId);
    return {
      ok: true,
      draftId: existing.id,
      draftBody: bodyText.trim() || existing.bodyText,
      draftRowsJson: formatSpecBomRowsJson(rowsParsed.rows),
      message: "草稿已更新",
    };
  }

  const draft = await prisma.attachmentTextVersion.create({
    data: {
      subjectType,
      supplyOfferId: subjectType === "SUPPLY_OFFER" ? subjectId : null,
      customerLeadId: subjectType === "CUSTOMER_LEAD" ? subjectId : null,
      status: "DRAFT",
      bodyText: bodyText.trim() || formatSpecBomRowsJson(rowsParsed.rows),
      structuredRows: rowsJson,
      aiProofreadMeta: { notes: ["手动贴上／编辑"], skipped: true },
      sourceAttachmentId: attachmentId,
      createdById: ctx.userId,
    },
  });

  revalidateSubjectPaths(subjectType, subjectId);
  return {
    ok: true,
    draftId: draft.id,
    draftBody: draft.bodyText,
    draftRowsJson: formatSpecBomRowsJson(rowsParsed.rows),
    message: "草稿已保存",
  };
}

/**
 * User confirm SPEC extract: DRAFT → CONFIRMED; previous for same attachment → SUPERSEDED.
 * Never auto-called from OCR/AI. Does not touch supply template fields.
 */
export async function confirmSpecTextAction(
  _prev: AttachmentActionState,
  formData: FormData,
): Promise<AttachmentActionState> {
  const ctx = await requireTradingContext();
  try {
    assertCanEdit(ctx);
  } catch (e) {
    if (e instanceof PermissionError) return formError(e.message);
    throw e;
  }

  let draftId = String(formData.get("draftId") || "").trim();
  const bodyText = String(formData.get("bodyText") || "");
  const rowsParsed = parseSpecBomRowsInput(
    String(formData.get("structuredRowsJson") || ""),
  );
  if (rowsParsed.error) return formError(rowsParsed.error);

  const subjectTypeIn = parseSubjectType(formData.get("subjectType"));
  const subjectIdIn = String(formData.get("subjectId") || "").trim();
  const attachmentIdIn =
    String(formData.get("attachmentId") || "").trim() || null;

  if (!draftId) {
    if (!subjectTypeIn || !subjectIdIn) {
      return formError("请先保存草稿或填写主体");
    }
    if (!bodyText.trim() && rowsParsed.rows.length === 0) {
      return formError("确认前请填写全文或表列");
    }
    const created = await prisma.attachmentTextVersion.create({
      data: {
        subjectType: subjectTypeIn,
        supplyOfferId: subjectTypeIn === "SUPPLY_OFFER" ? subjectIdIn : null,
        customerLeadId: subjectTypeIn === "CUSTOMER_LEAD" ? subjectIdIn : null,
        status: "DRAFT",
        bodyText: bodyText.trim() || formatSpecBomRowsJson(rowsParsed.rows),
        structuredRows: rowsParsed.rows as Prisma.InputJsonValue,
        aiProofreadMeta: { notes: ["确认时自草稿区建立"], skipped: true },
        sourceAttachmentId: attachmentIdIn,
        createdById: ctx.userId,
      },
    });
    draftId = created.id;
  }

  const draft = await prisma.attachmentTextVersion.findUnique({
    where: { id: draftId },
    include: {
      sourceAttachment: {
        select: { id: true, fileName: true, displayTitle: true },
      },
    },
  });
  if (!draft || draft.status !== "DRAFT") return formError("草稿不存在或已确认");

  const subjectType = draft.subjectType as ContractSubjectType;
  const subjectId = draft.supplyOfferId || draft.customerLeadId;
  if (!subjectId) return formError("草稿未关联主体");

  const finalText = bodyText.trim() ? bodyText : draft.bodyText;
  const finalRows =
    rowsParsed.rows.length > 0
      ? rowsParsed.rows
      : parseSpecBomRows(draft.structuredRows);
  if (!finalText.trim() && finalRows.length === 0) {
    return formError("确认前请填写全文或表列");
  }

  const actor = actorDisplayName(ctx);
  const attachmentLabel = draft.sourceAttachment
    ? attachmentDisplayLabel({
        displayTitle: draft.sourceAttachment.displayTitle,
        fileName: draft.sourceAttachment.fileName,
      })
    : "手贴规格";

  const confirmed = await prisma.$transaction(async (tx) => {
    const previousWhere = draft.sourceAttachmentId
      ? {
          status: "CONFIRMED" as const,
          sourceAttachmentId: draft.sourceAttachmentId,
        }
      : {
          status: "CONFIRMED" as const,
          sourceAttachmentId: null as string | null,
          ...(draft.supplyOfferId
            ? { supplyOfferId: draft.supplyOfferId }
            : { customerLeadId: draft.customerLeadId! }),
        };

    const previous = await tx.attachmentTextVersion.findFirst({
      where: previousWhere,
    });

    if (previous) {
      await tx.attachmentTextVersion.update({
        where: { id: previous.id },
        data: { status: "SUPERSEDED" },
      });
    }

    const row = await tx.attachmentTextVersion.update({
      where: { id: draft.id },
      data: {
        bodyText: finalText.trim() || formatSpecBomRowsJson(finalRows),
        structuredRows: finalRows as Prisma.InputJsonValue,
        status: "CONFIRMED",
        confirmedAt: new Date(),
        confirmedById: ctx.userId,
      },
    });

    await appendUpdateLog(
      planSpecTextConfirmLog({
        subjectType,
        supplyOfferId: draft.supplyOfferId ?? undefined,
        customerLeadId: draft.customerLeadId ?? undefined,
        actorUserId: ctx.userId,
        actorDisplayName: actor,
        versionId: row.id,
        attachmentLabel,
        rowCount: finalRows.length,
        supersededId: previous?.id,
      }),
      tx,
    );

    return row;
  });

  revalidateSubjectPaths(subjectType, subjectId);
  return {
    ok: true,
    message: `已确认规格／BOM「${attachmentLabel}」（不会被 OCR／AI 自动覆盖；不回填模版）`,
    draftId: confirmed.id,
    draftBody: confirmed.bodyText,
    draftRowsJson: formatSpecBomRowsJson(finalRows),
  };
}

/**
 * Generate SPEC／BOM PDF from a CONFIRMED extract (table + supply master fields).
 * Stores to OSS (or local stub), updates version pdf* fields, appends update log.
 * Available to all signed-in members (read-path export; not gated by canEdit).
 */
export async function generateSpecPdfAction(
  _prev: AttachmentActionState,
  formData: FormData,
): Promise<AttachmentActionState> {
  const ctx = await requireTradingContext();
  const versionId = String(formData.get("versionId") || "").trim();
  if (!versionId) return formError("缺少规格版本");

  const version = await prisma.attachmentTextVersion.findUnique({
    where: { id: versionId },
    include: {
      sourceAttachment: {
        select: { id: true, fileName: true, displayTitle: true },
      },
      supplyOffer: {
        select: {
          id: true,
          title: true,
          brand: true,
          model: true,
          nicLabel: true,
          packageTag: true,
          tradeLocations: true,
          quantityAvailable: true,
          moq: true,
          paymentMethods: true,
          currencies: true,
          quoteMin: true,
          quoteMax: true,
          offlineCollect: true,
          templateNote: true,
          party: { select: { name: true } },
        },
      },
      customerLead: {
        select: {
          id: true,
          title: true,
          companyName: true,
          party: { select: { name: true } },
        },
      },
    },
  });

  if (!version || version.status !== "CONFIRMED") {
    return formError("仅已确认的规格／BOM 可导出 PDF");
  }

  const subjectType = version.subjectType as ContractSubjectType;
  const subjectId = version.supplyOfferId || version.customerLeadId;
  if (!subjectId) return formError("规格未关联货源／客源");

  const rows = parseSpecBomRows(version.structuredRows);
  const attachmentLabel = version.sourceAttachment
    ? attachmentDisplayLabel({
        displayTitle: version.sourceAttachment.displayTitle,
        fileName: version.sourceAttachment.fileName,
      })
    : "手贴规格";

  let title = "";
  let partyName = "";
  let subjectKindLabel = "货源";
  const offer = version.supplyOffer;
  const supplyMaster = offer
    ? {
        packageTag: offer.packageTag,
        tradeLocations: offer.tradeLocations,
        brand: offer.brand,
        model: offer.model,
        nicLabel: offer.nicLabel,
        quantityAvailable: offer.quantityAvailable,
        moq: offer.moq,
        paymentMethods: offer.paymentMethods,
        currencies: offer.currencies,
        quoteMin: offer.quoteMin,
        quoteMax: offer.quoteMax,
        offlineCollect: offer.offlineCollect,
        templateNote: offer.templateNote,
      }
    : null;
  if (subjectType === "SUPPLY_OFFER" && offer) {
    title =
      offer.title?.trim() ||
      [offer.brand, offer.model].filter(Boolean).join(" ") ||
      "货源";
    partyName = offer.party.name;
    subjectKindLabel = "货源";
  } else if (version.customerLead) {
    title =
      version.customerLead.title?.trim() ||
      version.customerLead.companyName ||
      "客源";
    partyName = version.customerLead.party.name;
    subjectKindLabel = "客源";
  }

  // Dynamic import keeps pdfkit out of the Turbopack graph for other actions.
  const { buildSpecBomPdf, buildSpecPdfFileName } = await import(
    "@/lib/pdf/specBomPdf"
  );

  let pdfBytes: Buffer;
  try {
    pdfBytes = await buildSpecBomPdf({
      brandName: "VH systems",
      title,
      partyName,
      subjectKindLabel,
      attachmentLabel,
      rows,
      supply: supplyMaster,
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "PDF 生成失败";
    return formError(msg);
  }

  const fileName = buildSpecPdfFileName({
    attachmentLabel,
    versionId: version.id,
  });
  const storage = getObjectStorage();
  const key = buildStorageKey({
    subjectType,
    subjectId,
    fileName,
  });
  const uploaded = await storage.upload({
    key,
    body: pdfBytes,
    contentType: "application/pdf",
  });

  const actor = actorDisplayName(ctx);

  await prisma.$transaction(async (tx) => {
    await tx.attachmentTextVersion.update({
      where: { id: version.id },
      data: {
        pdfStorageKey: uploaded.key,
        pdfFileUrl: uploaded.url,
        pdfFileName: fileName,
        pdfSizeBytes: pdfBytes.length,
        pdfGeneratedAt: new Date(),
        pdfGeneratedById: ctx.userId,
      },
    });

    await appendUpdateLog(
      planSpecPdfExportLog({
        subjectType,
        supplyOfferId: version.supplyOfferId ?? undefined,
        customerLeadId: version.customerLeadId ?? undefined,
        actorUserId: ctx.userId,
        actorDisplayName: actor,
        versionId: version.id,
        attachmentLabel,
        fileName,
        storageKey: uploaded.key,
        fileUrl: uploaded.url,
        sizeBytes: pdfBytes.length,
        rowCount: rows.length,
      }),
      tx,
    );
  });

  revalidateSubjectPaths(subjectType, subjectId);
  return {
    ok: true,
    message: `已生成 PDF「${fileName}」`,
    pdfUrl: uploaded.url,
    pdfFileName: fileName,
    draftId: version.id,
  };
}

/** Helpers for pages (not actions). */
export type AttachmentListItem = {
  id: string;
  kind: AttachmentKind;
  displayTitle: string | null;
  fileName: string;
  mimeType: string | null;
  sizeBytes: number;
  fileUrl: string;
  createdAt: string;
  uploadedByLabel: string;
};

export type ContractTextView = {
  id: string;
  role: ContractTextRole;
  status: "DRAFT" | "CONFIRMED" | "SUPERSEDED";
  bodyText: string;
  ocrRaw: string | null;
  aiProofreadMeta: unknown;
  confirmedAt: string | null;
  updatedAt: string;
};

export type SpecTextView = {
  id: string;
  status: "DRAFT" | "CONFIRMED" | "SUPERSEDED";
  bodyText: string;
  structuredRows: SpecBomRow[];
  ocrRaw: string | null;
  aiProofreadMeta: unknown;
  sourceAttachmentId: string | null;
  confirmedAt: string | null;
  updatedAt: string;
  pdfFileUrl: string | null;
  pdfFileName: string | null;
};
