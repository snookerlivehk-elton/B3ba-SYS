import { describe, expect, it } from "vitest";
import { diffLines } from "./textDiff";
import {
  explainDiffFromTexts,
  explainDiffHeuristic,
  formatChangedHunksForPrompt,
} from "./contractDiffExplain";

describe("explainDiffHeuristic", () => {
  it("reports identical texts", () => {
    const r = explainDiffFromTexts("同一段\n文字", "同一段\n文字");
    expect(r.source).toBe("heuristic");
    expect(r.bullets[0]).toMatch(/无差异/);
  });

  it("summarizes title change", () => {
    const original = "设备采购合同\n甲方：甲公司\n条款正文";
    const signed = "产品采购合同补充协议\n甲方：甲公司\n条款正文";
    const r = explainDiffFromTexts(original, signed);
    expect(r.bullets.some((b) => b.includes("标题") || b.includes("设备采购"))).toBe(
      true,
    );
    expect(r.bullets.join("")).toMatch(/产品采购合同补充协议/);
  });

  it("summarizes address and 联系人→法人 style changes", () => {
    const original = [
      "设备采购合同",
      "甲方地址：上海市浦东新区旧路 1 号",
      "联系人：张三",
      "鉴于双方就设备采购事宜协商一致，特订立本合同，条款如下。",
    ].join("\n");
    const signed = [
      "产品采购合同补充协议",
      "甲方地址：深圳市南山区新路 8 号",
      "法定代表人：李四",
      "鉴于双方就产品采购补充事项协商一致。",
    ].join("\n");
    const r = explainDiffFromTexts(original, signed);
    const text = r.bullets.join("｜");
    expect(text).toMatch(/标题|设备采购|产品采购/);
    expect(text).toMatch(/甲方地址/);
    expect(text).toMatch(/联系人|法人/);
    expect(text).toMatch(/序言|段落/);
  });

  it("formats changed hunks for prompts", () => {
    const chunks = diffLines("甲\n乙", "甲\n丙");
    const prompt = formatChangedHunksForPrompt(chunks);
    expect(prompt).toMatch(/− 乙/);
    expect(prompt).toMatch(/\+ 丙/);
    expect(prompt).not.toMatch(/甲/);
  });

  it("caps bullet count", () => {
    const original = Array.from({ length: 20 }, (_, i) => `旧行${i}`).join("\n");
    const signed = Array.from({ length: 20 }, (_, i) => `新行${i}`).join("\n");
    const r = explainDiffHeuristic(diffLines(original, signed), {
      maxBullets: 3,
    });
    expect(r.bullets.length).toBeLessThanOrEqual(3);
  });
});
