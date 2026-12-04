import { describe, expect, it } from "vitest";
import {
  OPENROUTER_DEEPSEEK_CHAT,
  OPENROUTER_DEEPSEEK_VISION,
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
