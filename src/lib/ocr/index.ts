import { OpenRouterVisionOcrProvider } from "./openrouterVision";
import { StubOcrProvider } from "./stub";
import type { OcrProvider } from "./types";

export type {
  OcrInput,
  OcrResult,
  OcrProvider,
  OcrPurpose,
  OcrImagePart,
} from "./types";
export { collectOcrImageParts, ocrPromptForPurpose } from "./types";
export { StubOcrProvider } from "./stub";
export { OpenRouterVisionOcrProvider } from "./openrouterVision";
export {
  emptyOcrDraftMessage,
  ocrAssistEnabled,
  validateOcrPipelineInput,
  visionOcrConfigured,
} from "./pipelineInput";

/**
 * Provider choice (2026-12-05):
 * - Prefer OpenRouter vision as pluggable OCR when OPENROUTER_API_KEY is set
 *   (Alibaba Document OCR not bundled — same region as OSS but needs separate API).
 * - Otherwise stub: paste path still works; never crashes.
 */
export function getOcrProvider(): OcrProvider {
  const enabled = process.env.AI_OCR_ASSIST_ENABLED !== "false";
  if (enabled && process.env.OPENROUTER_API_KEY?.trim()) {
    return new OpenRouterVisionOcrProvider();
  }
  return new StubOcrProvider();
}
