/**
 * OpenRouter DeepSeek defaults (VH systems / 2026-12-05).
 * Text: DeepSeek V4.1 Flash. Vision OCR: same slug — OpenRouter lists
 * image+text input for deepseek/deepseek-v4.1-flash (not the older text-only
 * deepseek-v4-flash / deepseek-v4-flash-0731 family). Override via AI_MODEL_*.
 */
export const OPENROUTER_DEEPSEEK_CHAT = "deepseek/deepseek-v4.1-flash";
/** Must accept image input on OpenRouter (OCR). */
export const OPENROUTER_DEEPSEEK_VISION = "deepseek/deepseek-v4.1-flash";

/** Known OpenRouter DeepSeek slugs that are text-only (no image OCR). */
const TEXT_ONLY_DEEPSEEK_SLUGS = new Set([
  "deepseek/deepseek-chat",
  "deepseek/deepseek-v4-flash",
  "deepseek/deepseek-v4-flash-0731",
  "deepseek/deepseek-v4-pro",
  "deepseek/deepseek-v4-pro-0813",
  "deepseek/deepseek-v4-flash-latest",
  "~deepseek/deepseek-v4-flash-latest",
]);

/**
 * Heuristic: slug is known text-only, or name lacks vision／vl／gpt-4o／gemini
 * while looking like a chat-only DeepSeek flash/pro without v4.1.
 * Used for Settings warnings + clearer OCR errors — not a hard block.
 */
export function looksLikeTextOnlyVisionModel(
  model: string | null | undefined,
): boolean {
  const slug = (model || "").trim().toLowerCase();
  if (!slug) return false;
  if (TEXT_ONLY_DEEPSEEK_SLUGS.has(slug)) return true;
  if (slug.includes("vision") || slug.includes("-vl") || slug.includes("gpt-4o")) {
    return false;
  }
  if (slug.includes("gemini") && slug.includes("flash")) return false;
  // Explicitly allow the multimodal V4.1 Flash default.
  if (slug === OPENROUTER_DEEPSEEK_VISION) return false;
  if (slug === "deepseek/deepseek-v4-flash-vision-exp") return false;
  // Older dated／undated DeepSeek flash/pro without vision in the name.
  if (/^deepseek\/deepseek-v4-(flash|pro)(-\d+)?$/.test(slug)) return true;
  return false;
}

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
