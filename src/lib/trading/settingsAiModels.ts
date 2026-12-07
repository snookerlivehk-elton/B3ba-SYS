import {
  OPENROUTER_DEEPSEEK_CHAT,
  OPENROUTER_DEEPSEEK_VISION,
  looksLikeTextOnlyVisionModel,
  resolveChatModel,
  resolveVisionModel,
} from "@/lib/ai/models";

export { looksLikeTextOnlyVisionModel };

/** SystemConfig keys for OpenRouter model slots (no API keys). */
export const AI_TEXT_MODEL_KEY = "ai.model.text";
export const AI_VISION_MODEL_KEY = "ai.model.vision";

export type AiModelSource = "db" | "env" | "default";

export type ResolvedAiModelSlot = {
  model: string;
  source: AiModelSource;
  /** Stored DB override (trimmed); null when unset → env/default applies */
  dbValue: string | null;
};

export type AiModelFormValues = {
  textModel: string | null;
  visionModel: string | null;
};

/** OpenRouter-style slug: vendor/model… */
const MODEL_ID_RE = /^[a-zA-Z0-9][a-zA-Z0-9._:/-]{0,119}$/;

export function normalizeModelId(raw: unknown): string {
  return String(raw ?? "").trim();
}

export function validateModelId(model: string): string | null {
  if (!model) return null; // empty = clear override
  if (model.length > 120) return "模型 id 过长（最多 120 字）";
  if (!MODEL_ID_RE.test(model)) {
    return "模型 id 格式无效（例：deepseek/deepseek-v4.1-flash）";
  }
  return null;
}

export function aiModelValuesFromForm(
  formData: FormData,
): { ok: true; values: AiModelFormValues } | { ok: false; error: string } {
  const textModel = normalizeModelId(formData.get("textModel"));
  const visionModel = normalizeModelId(formData.get("visionModel"));

  const textErr = validateModelId(textModel);
  if (textErr) return { ok: false, error: `文字模型：${textErr}` };
  const visionErr = validateModelId(visionModel);
  if (visionErr) return { ok: false, error: `Vision 模型：${visionErr}` };

  return {
    ok: true,
    values: {
      textModel: textModel || null,
      visionModel: visionModel || null,
    },
  };
}

function firstEnv(...keys: string[]): string | null {
  for (const key of keys) {
    const v = process.env[key]?.trim();
    if (v) return v;
  }
  return null;
}

/** Env candidates for the text slot (proofread / structure / intake). */
export function textModelEnvCandidates(): Array<string | undefined> {
  return [
    process.env.AI_MODEL_DEFAULT,
    process.env.AI_MODEL_OCR_ASSIST,
    process.env.AI_MODEL_INTAKE,
    process.env.AI_MODEL_SUPPLY_INTAKE,
    process.env.AI_MODEL_CONTRACT,
  ];
}

/**
 * Env candidates for the vision slot (image OCR).
 * Do not fall back to AI_MODEL_DEFAULT — that slot is often a text-only chat model.
 */
export function visionModelEnvCandidates(): Array<string | undefined> {
  return [process.env.AI_MODEL_VISION];
}

export function describeTextModelSlot(
  dbValue: string | null | undefined,
): ResolvedAiModelSlot {
  const db = normalizeModelId(dbValue) || null;
  if (db) {
    return { model: db, source: "db", dbValue: db };
  }
  const env = firstEnv(
    "AI_MODEL_DEFAULT",
    "AI_MODEL_OCR_ASSIST",
    "AI_MODEL_INTAKE",
    "AI_MODEL_SUPPLY_INTAKE",
    "AI_MODEL_CONTRACT",
  );
  if (env) {
    return { model: env, source: "env", dbValue: null };
  }
  return {
    model: OPENROUTER_DEEPSEEK_CHAT,
    source: "default",
    dbValue: null,
  };
}

export function describeVisionModelSlot(
  dbValue: string | null | undefined,
): ResolvedAiModelSlot {
  const db = normalizeModelId(dbValue) || null;
  if (db) {
    return { model: db, source: "db", dbValue: db };
  }
  const env = firstEnv("AI_MODEL_VISION");
  if (env) {
    return { model: env, source: "env", dbValue: null };
  }
  return {
    model: OPENROUTER_DEEPSEEK_VISION,
    source: "default",
    dbValue: null,
  };
}

/** Effective text model: DB → env → DeepSeek default. */
export function resolveTextModelSlot(
  dbValue: string | null | undefined,
): string {
  return resolveChatModel(
    normalizeModelId(dbValue) || undefined,
    ...textModelEnvCandidates(),
  );
}

/** Effective vision model: DB → env → DeepSeek default. */
export function resolveVisionModelSlot(
  dbValue: string | null | undefined,
): string {
  return resolveVisionModel(
    normalizeModelId(dbValue) || undefined,
    ...visionModelEnvCandidates(),
  );
}

export function aiModelSourceLabel(source: AiModelSource): string {
  switch (source) {
    case "db":
      return "资料库";
    case "env":
      return "环境变数";
    default:
      return "内建预设";
  }
}

/** Whether OPENROUTER_API_KEY is present (never expose the value). */
export function openRouterKeyConfigured(): boolean {
  return Boolean(process.env.OPENROUTER_API_KEY?.trim());
}
