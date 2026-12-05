import { describe, expect, it } from "vitest";
import {
  buildOfflineDraft,
  generateDocumentDraft,
  reviseDocumentDraft,
} from "./docGen";

describe("docGen", () => {
  it("buildOfflineDraft includes brief and OCR", () => {
    const text = buildOfflineDraft({
      templateName: "报价函",
      briefText: "8卡 H100，香港交货",
      ocrText: "品牌：NVIDIA",
      outlineHint: "抬头／规格／报价",
    });
    expect(text).toContain("报价函");
    expect(text).toContain("8卡 H100");
    expect(text).toContain("NVIDIA");
    expect(text).toContain("抬头／规格／报价");
  });

  it("buildOfflineDraft includes linked field snapshot", () => {
    const text = buildOfflineDraft({
      templateName: "报价函",
      briefText: "",
      linkedSnapshot: "【货源】现货 H100\nParty：甲公司\n原单价：120 万 CNY",
    });
    expect(text).toContain("关联货源／客源字段");
    expect(text).toContain("甲公司");
    expect(text).toContain("120 万");
  });

  it("generateDocumentDraft degrades without OpenRouter key", async () => {
    const prev = process.env.OPENROUTER_API_KEY;
    delete process.env.OPENROUTER_API_KEY;
    const result = await generateDocumentDraft({
      systemPrompt: "Write a short quote letter.",
      templateName: "报价函",
      briefText: "现货 4 卡，国内交货",
    });
    expect(result.skipped).toBe(true);
    expect(result.skipReason).toBe("no_openrouter");
    expect(result.text).toContain("现货 4 卡");
    if (prev !== undefined) process.env.OPENROUTER_API_KEY = prev;
  });

  it("generateDocumentDraft injects linked snapshot when brief empty", async () => {
    const prev = process.env.OPENROUTER_API_KEY;
    delete process.env.OPENROUTER_API_KEY;
    const result = await generateDocumentDraft({
      systemPrompt: "Write a quote.",
      templateName: "报价函",
      briefText: "  ",
      linkedSnapshot: "【货源】H100\n付款方式：TT",
    });
    expect(result.skipped).toBe(true);
    expect(result.skipReason).toBe("no_openrouter");
    expect(result.text).toContain("付款方式：TT");
    if (prev !== undefined) process.env.OPENROUTER_API_KEY = prev;
  });

  it("generateDocumentDraft injects Top N few-shot skill snippets", async () => {
    const prev = process.env.OPENROUTER_API_KEY;
    delete process.env.OPENROUTER_API_KEY;
    const result = await generateDocumentDraft({
      systemPrompt: "Write a quote.",
      templateName: "报价函",
      briefText: "新需求：4卡期货",
      fewShotExamples: [
        {
          id: "ex1",
          title: "旧定稿A",
          briefText: "8卡现货",
          bodyText: "定稿正文样例甲",
          createdAt: new Date("2026-12-05T00:00:00Z"),
        },
      ],
    });
    expect(result.skipped).toBe(true);
    expect(result.text).toContain("定稿样例（few-shot）");
    expect(result.text).toContain("定稿正文样例甲");
    expect(result.notes.some((n) => n.includes("1 条定稿样例"))).toBe(true);
    if (prev !== undefined) process.env.OPENROUTER_API_KEY = prev;
  });

  it("generateDocumentDraft handles empty brief", async () => {
    const result = await generateDocumentDraft({
      systemPrompt: "x",
      templateName: "介绍",
      briefText: "  ",
    });
    expect(result.skipped).toBe(true);
    expect(result.skipReason).toBe("empty");
  });

  it("reviseDocumentDraft degrades without key", async () => {
    const prev = process.env.OPENROUTER_API_KEY;
    delete process.env.OPENROUTER_API_KEY;
    const result = await reviseDocumentDraft({
      systemPrompt: "Revise carefully.",
      templateName: "报价函",
      currentText: "原文草稿",
      instruction: "改成更正式",
    });
    expect(result.skipped).toBe(true);
    expect(result.text).toContain("原文草稿");
    expect(result.text).toContain("改成更正式");
    if (prev !== undefined) process.env.OPENROUTER_API_KEY = prev;
  });

  it("reviseDocumentDraft requires instruction", async () => {
    const result = await reviseDocumentDraft({
      systemPrompt: "x",
      templateName: "报价函",
      currentText: "草稿",
      instruction: "  ",
    });
    expect(result.skipped).toBe(true);
    expect(result.skipReason).toBe("empty_instruction");
    expect(result.text).toBe("草稿");
  });
});
