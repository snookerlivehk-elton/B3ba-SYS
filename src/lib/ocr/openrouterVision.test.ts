import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/ai/modelConfig", () => ({
  getConfiguredVisionModel: vi.fn(async () => "deepseek/deepseek-v4.1-flash"),
}));

import { getConfiguredVisionModel } from "@/lib/ai/modelConfig";
import { OpenRouterVisionOcrProvider } from "./openrouterVision";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.mocked(getConfiguredVisionModel).mockResolvedValue(
    "deepseek/deepseek-v4.1-flash",
  );
});

describe("OpenRouterVisionOcrProvider", () => {
  it("explains raw PDF without page images", async () => {
    process.env.OPENROUTER_API_KEY = "test-key";
    const r = await new OpenRouterVisionOcrProvider().extract({
      bytes: Buffer.from("%PDF-1.4"),
      mimeType: "application/pdf",
      fileName: "a.pdf",
      purpose: "contract",
    });
    expect(r.text).toBe("");
    expect(r.note || "").toMatch(/PDF 未转成页图/);
  });

  it("flags likely text-only vision model before calling API", async () => {
    process.env.OPENROUTER_API_KEY = "test-key";
    vi.mocked(getConfiguredVisionModel).mockResolvedValue(
      "deepseek/deepseek-v4-flash",
    );
    const r = await new OpenRouterVisionOcrProvider().extract({
      images: [{ bytes: Buffer.from("fake"), mimeType: "image/png" }],
      purpose: "contract",
    });
    expect(r.text).toBe("");
    expect(r.note || "").toMatch(/仅支持文字|Vision 槽模型/);
  });

  it("returns OpenRouter text when images succeed", async () => {
    process.env.OPENROUTER_API_KEY = "test-key";
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: async () => ({
          choices: [{ message: { content: "  合约全文  " } }],
        }),
      })),
    );
    const r = await new OpenRouterVisionOcrProvider().extract({
      images: [{ bytes: Buffer.from("img"), mimeType: "image/png" }],
      purpose: "contract",
    });
    expect(r.text).toBe("合约全文");
    expect(r.provider).toBe("openrouter-vision");
    expect(r.degraded).toBe(false);
  });
});
