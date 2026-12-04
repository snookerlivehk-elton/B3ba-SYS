import { describe, expect, it } from "vitest";
import { proofreadContractText } from "./proofread";

describe("proofreadContractText", () => {
  it("degrades without OpenRouter key", async () => {
    const prev = process.env.OPENROUTER_API_KEY;
    delete process.env.OPENROUTER_API_KEY;
    const result = await proofreadContractText({
      rawText: "甲方：测试公司",
      roleLabel: "合约原文",
    });
    expect(result.skipped).toBe(true);
    expect(result.text).toBe("甲方：测试公司");
    expect(result.notes.length).toBeGreaterThan(0);
    if (prev !== undefined) process.env.OPENROUTER_API_KEY = prev;
  });

  it("handles empty input", async () => {
    const result = await proofreadContractText({ rawText: "  " });
    expect(result.skipped).toBe(true);
    expect(result.skipReason).toBe("empty");
  });
});
