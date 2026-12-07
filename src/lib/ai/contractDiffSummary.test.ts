import { describe, expect, it } from "vitest";
import { summarizeContractDiff } from "./contractDiffSummary";

describe("summarizeContractDiff", () => {
  it("falls back to heuristic annotation without OpenRouter key", async () => {
    const prev = process.env.OPENROUTER_API_KEY;
    delete process.env.OPENROUTER_API_KEY;
    const result = await summarizeContractDiff({
      original: "设备采购合同\n甲方地址：旧址",
      signed: "产品采购合同补充协议\n甲方地址：新址",
    });
    expect(result.source).toBe("heuristic");
    expect(result.bullets.length).toBeGreaterThan(0);
    expect(result.spans.length).toBeGreaterThan(0);
    expect(result.spans.every((s) => s.note.trim().length > 0)).toBe(true);
    expect(result.overview.conflict + result.overview.aOnly + result.overview.bHint).toBe(
      result.spans.length,
    );
    expect(result.note || "").toMatch(/OpenRouter|规则/);
    if (prev !== undefined) process.env.OPENROUTER_API_KEY = prev;
  });

  it("handles empty sides", async () => {
    const result = await summarizeContractDiff({ original: "  ", signed: "" });
    expect(result.bullets[0]).toMatch(/无合约文字/);
    expect(result.spans).toEqual([]);
  });
});
