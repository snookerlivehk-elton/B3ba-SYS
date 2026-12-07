/**
 * User-facing validation for contract／SPEC OCR → draft pipelines.
 * Distinguishes empty paste-only submit from missing OpenRouter Vision config.
 */

export type OcrPipelineKind = "contract" | "spec";

export function ocrAssistEnabled(): boolean {
  return process.env.AI_OCR_ASSIST_ENABLED !== "false";
}

/** Vision OCR needs OpenRouter key and OCR assist not disabled. */
export function visionOcrConfigured(): boolean {
  return (
    Boolean(process.env.OPENROUTER_API_KEY?.trim()) && ocrAssistEnabled()
  );
}

/**
 * Returns a form error when the user cannot proceed, else null.
 * Paste-only never requires OCR／OpenRouter — only attachment image OCR does.
 */
export function validateOcrPipelineInput(args: {
  kind: OcrPipelineKind;
  pasteText: string;
  attachmentId: string | null;
  visionReady?: boolean;
}): string | null {
  const paste = args.pasteText.trim();
  const hasAttachment = Boolean(args.attachmentId?.trim());
  const visionReady = args.visionReady ?? visionOcrConfigured();

  if (!paste && !hasAttachment) {
    return args.kind === "spec"
      ? "请先贴上规格／BOM 文字，或选择 SPEC 附件后再生成草稿"
      : "请先贴上合约文字，或选择附件后再生成草稿";
  }

  if (hasAttachment && !visionReady && !paste) {
    return args.kind === "spec"
      ? "未配置 OpenRouter API Key：无法对 SPEC 附件做图片 OCR。请在伺服器环境变量或 Cursor Secrets 设置 OPENROUTER_API_KEY，或改为贴上规格／BOM 文字后生成草稿"
      : "未配置 OpenRouter API Key：无法对附件做图片 OCR。请在伺服器环境变量或 Cursor Secrets 设置 OPENROUTER_API_KEY，或改为贴上合约文字后生成草稿";
  }

  return null;
}

/** Residual empty-result message after OCR／proofread when validation already passed. */
export function emptyOcrDraftMessage(args: {
  kind: OcrPipelineKind;
  attachmentId: string | null;
  visionReady?: boolean;
}): string {
  const hasAttachment = Boolean(args.attachmentId?.trim());
  const visionReady = args.visionReady ?? visionOcrConfigured();

  if (hasAttachment && !visionReady) {
    return args.kind === "spec"
      ? "未配置 OpenRouter API Key：无法识别 SPEC 附件。请设置 OPENROUTER_API_KEY，或贴上文字后重试"
      : "未配置 OpenRouter API Key：无法识别附件。请设置 OPENROUTER_API_KEY，或贴上文字后重试";
  }

  if (hasAttachment) {
    return args.kind === "spec"
      ? "未能从附件识别文字：请贴上规格／BOM 内容后重试，或确认附件为可读图片且 Vision 模型可用"
      : "未能从附件识别文字：请贴上合约内容后重试，或确认附件为可读图片且 Vision 模型可用";
  }

  return args.kind === "spec"
    ? "未能取得文字：请贴上规格／BOM 内容后重试"
    : "未能取得文字：请贴上合约内容后重试";
}
