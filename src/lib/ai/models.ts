/**
 * OpenRouter DeepSeek defaults (VH systems / 2026-12-05).
 * Chat + vision both use DeepSeek V4.1 Flash (text+image on OpenRouter).
 * Override per-role via AI_MODEL_* env; see .env.example.
 */
export const OPENROUTER_DEEPSEEK_CHAT = "deepseek/deepseek-v4.1-flash";
export const OPENROUTER_DEEPSEEK_VISION = "deepseek/deepseek-v4.1-flash";

/** Text / proofread / structured fallback when env vars are unset. */
export function resolveChatModel(
  ...candidates: Array<string | undefined>
): string {
  for (const c of candidates) {
    const v = c?.trim();
    if (v) return v;
  }
  return OPENROUTER_DEEPSEEK_CHAT;
}

/** Image OCR vision model; optional AI_MODEL_VISION preferred. */
export function resolveVisionModel(
  ...candidates: Array<string | undefined>
): string {
  for (const c of candidates) {
    const v = c?.trim();
    if (v) return v;
  }
  return OPENROUTER_DEEPSEEK_VISION;
}
