/**
 * Validation for P2 dual-file one-button contract compare.
 * Each side (A＝原文 / B＝签回) needs file, existing attachment, or paste.
 */

import { visionOcrConfigured } from "./pipelineInput";

export type DualSideInput = {
  pasteText: string;
  attachmentId: string | null;
  hasFile: boolean;
};

export function validateDualCompareSideInput(
  side: DualSideInput,
  label: "原文" | "签回",
  visionReady?: boolean,
): string | null {
  const paste = side.pasteText.trim();
  const hasAttachment = Boolean(side.attachmentId?.trim());
  const ready = visionReady ?? visionOcrConfigured();

  if (!paste && !hasAttachment && !side.hasFile) {
    return `请为${label}（文件${label === "原文" ? "A" : "B"}）上传档案、选择已有附件，或贴上文字`;
  }

  if ((side.hasFile || hasAttachment) && !ready && !paste) {
    return `未配置 OpenRouter API Key：无法对${label}附件做图片 OCR。请设置 OPENROUTER_API_KEY，或改为贴上合约文字`;
  }

  return null;
}

export function validateDualCompareInput(args: {
  sideA: DualSideInput;
  sideB: DualSideInput;
  visionReady?: boolean;
}): string | null {
  return (
    validateDualCompareSideInput(args.sideA, "原文", args.visionReady) ||
    validateDualCompareSideInput(args.sideB, "签回", args.visionReady)
  );
}
