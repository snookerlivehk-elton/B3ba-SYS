/**
 * Validation for P2 dual-file one-button contract compare.
 * Record mode: each side needs file, existing attachment, or paste.
 * Standalone mode: file or paste only (no supply／customer attachment pick).
 */

import { visionOcrConfigured } from "./pipelineInput";

export type DualSideInput = {
  pasteText: string;
  attachmentId: string | null;
  hasFile: boolean;
  /** Client-rasterized PDF／image parts ready for Vision OCR. */
  hasImages?: boolean;
};

export type DualCompareInputMode = "record" | "standalone";

export function validateDualCompareSideInput(
  side: DualSideInput,
  label: "原文" | "签回",
  visionReady?: boolean,
  mode: DualCompareInputMode = "record",
): string | null {
  const paste = side.pasteText.trim();
  const hasAttachment = Boolean(side.attachmentId?.trim());
  const ready = visionReady ?? visionOcrConfigured();
  const fileLetter = label === "原文" ? "A" : "B";

  const hasMedia = side.hasFile || Boolean(side.hasImages);

  if (mode === "standalone") {
    if (!paste && !hasMedia) {
      return `请为${label}（文件${fileLetter}）上传档案或贴上文字`;
    }
  } else if (!paste && !hasAttachment && !hasMedia) {
    return `请为${label}（文件${fileLetter}）上传档案、选择已有附件，或贴上文字`;
  }

  if ((hasMedia || hasAttachment) && !ready && !paste) {
    return `未配置 OpenRouter API Key：无法对${label}附件做图片 OCR。请设置 OPENROUTER_API_KEY，或改为贴上合约文字`;
  }

  return null;
}

export function validateDualCompareInput(args: {
  sideA: DualSideInput;
  sideB: DualSideInput;
  visionReady?: boolean;
  mode?: DualCompareInputMode;
}): string | null {
  const mode = args.mode ?? "record";
  return (
    validateDualCompareSideInput(
      args.sideA,
      "原文",
      args.visionReady,
      mode,
    ) ||
    validateDualCompareSideInput(args.sideB, "签回", args.visionReady, mode)
  );
}
