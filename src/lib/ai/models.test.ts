import { describe, expect, it } from "vitest";
import {
  OPENROUTER_DEEPSEEK_CHAT,
  OPENROUTER_DEEPSEEK_VISION,
  looksLikeTextOnlyVisionModel,
  resolveChatModel,
  resolveVisionModel,
} from "./models";

describe("resolveChatModel", () => {
  it("defaults to DeepSeek chat slug", () => {
    expect(resolveChatModel(undefined, "  ")).toBe(OPENROUTER_DEEPSEEK_CHAT);
  });

  it("prefers first non-empty candidate", () => {
    expect(resolveChatModel("", " deepseek/deepseek-chat ", "x")).toBe(
      "deepseek/deepseek-chat",
    );
  });
});

describe("resolveVisionModel", () => {
  it("defaults to DeepSeek vision-capable slug", () => {
    expect(resolveVisionModel()).toBe(OPENROUTER_DEEPSEEK_VISION);
  });

  it("prefers AI_MODEL_VISION-style override", () => {
    expect(
      resolveVisionModel(
        "deepseek/deepseek-v4-flash-vision-exp",
        OPENROUTER_DEEPSEEK_CHAT,
      ),
    ).toBe("deepseek/deepseek-v4-flash-vision-exp");
  });
});

describe("looksLikeTextOnlyVisionModel", () => {
  it("flags known text-only DeepSeek slugs", () => {
    expect(looksLikeTextOnlyVisionModel("deepseek/deepseek-chat")).toBe(true);
    expect(looksLikeTextOnlyVisionModel("deepseek/deepseek-v4-flash")).toBe(
      true,
    );
    expect(
      looksLikeTextOnlyVisionModel("deepseek/deepseek-v4-flash-0731"),
    ).toBe(true);
  });

  it("allows multimodal defaults", () => {
    expect(looksLikeTextOnlyVisionModel(OPENROUTER_DEEPSEEK_VISION)).toBe(
      false,
    );
    expect(
      looksLikeTextOnlyVisionModel("deepseek/deepseek-v4-flash-vision-exp"),
    ).toBe(false);
    expect(looksLikeTextOnlyVisionModel("openai/gpt-4o-mini")).toBe(false);
  });
});
