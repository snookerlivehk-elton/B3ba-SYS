import { afterEach, describe, expect, it } from "vitest";
import {
  OPENROUTER_DEEPSEEK_CHAT,
  OPENROUTER_DEEPSEEK_VISION,
} from "@/lib/ai/models";
import {
  aiModelSourceLabel,
  aiModelValuesFromForm,
  describeTextModelSlot,
  describeVisionModelSlot,
  resolveTextModelSlot,
  resolveVisionModelSlot,
  validateModelId,
} from "./settingsAiModels";

const ENV_KEYS = [
  "AI_MODEL_DEFAULT",
  "AI_MODEL_OCR_ASSIST",
  "AI_MODEL_INTAKE",
  "AI_MODEL_SUPPLY_INTAKE",
  "AI_MODEL_CONTRACT",
  "AI_MODEL_VISION",
] as const;

const saved: Partial<Record<(typeof ENV_KEYS)[number], string | undefined>> =
  {};

function stashEnv() {
  for (const k of ENV_KEYS) {
    saved[k] = process.env[k];
    delete process.env[k];
  }
}

function restoreEnv() {
  for (const k of ENV_KEYS) {
    const v = saved[k];
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
}

afterEach(() => {
  restoreEnv();
});

describe("validateModelId", () => {
  it("allows empty (clear override)", () => {
    expect(validateModelId("")).toBeNull();
  });

  it("accepts OpenRouter-style slugs", () => {
    expect(validateModelId("deepseek/deepseek-v4.1-flash")).toBeNull();
    expect(validateModelId("openai/gpt-4o")).toBeNull();
  });

  it("rejects junk", () => {
    expect(validateModelId("bad model")).toMatch(/格式/);
    expect(validateModelId("x".repeat(121))).toMatch(/过长/);
  });
});

describe("aiModelValuesFromForm", () => {
  it("parses and trims slots", () => {
    const fd = new FormData();
    fd.set("textModel", "  deepseek/deepseek-chat  ");
    fd.set("visionModel", "");
    const r = aiModelValuesFromForm(fd);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.values.textModel).toBe("deepseek/deepseek-chat");
    expect(r.values.visionModel).toBeNull();
  });
});

describe("resolve / describe slots", () => {
  it("prefers DB over env over default for text", () => {
    stashEnv();
    process.env.AI_MODEL_DEFAULT = "env/text";
    expect(resolveTextModelSlot("db/text")).toBe("db/text");
    expect(describeTextModelSlot("db/text").source).toBe("db");

    expect(resolveTextModelSlot(null)).toBe("env/text");
    expect(describeTextModelSlot(null).source).toBe("env");

    delete process.env.AI_MODEL_DEFAULT;
    expect(resolveTextModelSlot("")).toBe(OPENROUTER_DEEPSEEK_CHAT);
    expect(describeTextModelSlot(null).source).toBe("default");
  });

  it("prefers DB over env over default for vision", () => {
    stashEnv();
    process.env.AI_MODEL_VISION = "env/vision";
    expect(resolveVisionModelSlot("db/vision")).toBe("db/vision");
    expect(describeVisionModelSlot("db/vision").source).toBe("db");

    expect(resolveVisionModelSlot(null)).toBe("env/vision");
    expect(describeVisionModelSlot(null).source).toBe("env");

    delete process.env.AI_MODEL_VISION;
    expect(resolveVisionModelSlot("")).toBe(OPENROUTER_DEEPSEEK_VISION);
    expect(describeVisionModelSlot(null)).toMatchObject({
      model: OPENROUTER_DEEPSEEK_VISION,
      source: "default",
    });
  });

  it("does not fall vision back to AI_MODEL_DEFAULT", () => {
    stashEnv();
    process.env.AI_MODEL_DEFAULT = "env/text-only-chat";
    expect(resolveVisionModelSlot(null)).toBe(OPENROUTER_DEEPSEEK_VISION);
    expect(describeVisionModelSlot(null).source).toBe("default");
  });
});

describe("aiModelSourceLabel", () => {
  it("labels sources in zh", () => {
    expect(aiModelSourceLabel("db")).toBe("资料库");
    expect(aiModelSourceLabel("env")).toBe("环境变数");
    expect(aiModelSourceLabel("default")).toBe("内建预设");
  });
});
