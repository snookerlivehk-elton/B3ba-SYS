import { describe, expect, it } from "vitest";
import { diffLines } from "./textDiff";
import {
  ensureSpanNotes,
  explainDiffFromTexts,
  explainDiffHeuristic,
  formatChangedHunksForPrompt,
} from "./contractDiffExplain";

describe("explainDiffHeuristic", () => {
  it("reports identical texts", () => {
    const r = explainDiffFromTexts("同一段\n文字", "同一段\n文字");
    expect(r.source).toBe("heuristic");
    expect(r.bullets[0]).toMatch(/无差异/);
    expect(r.spans).toEqual([]);
    expect(r.overview.conflict + r.overview.aOnly + r.overview.bHint).toBe(0);
  });

  it("summarizes title change as conflict with note", () => {
    const original = "设备采购合同\n甲方：甲公司\n条款正文";
    const signed = "产品采购合同补充协议\n甲方：甲公司\n条款正文";
    const r = explainDiffFromTexts(original, signed);
    expect(r.spans.length).toBeGreaterThan(0);
    expect(r.spans.every((s) => s.note.trim().length > 0)).toBe(true);
    expect(r.spans.some((s) => s.severity === "conflict")).toBe(true);
    expect(r.overview.conflict).toBeGreaterThan(0);
    expect(
      r.bodyParts.some(
        (p) => p.kind === "conflict" && "note" in p && p.note.length > 0,
      ),
    ).toBe(true);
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
    expect(r.spans.every((s) => /对照|签回|原文/.test(s.note))).toBe(true);
    const text = r.bullets.join("｜") + r.spans.map((s) => s.note).join("｜");
    expect(text).toMatch(/标题|设备采购|产品采购/);
    expect(text).toMatch(/甲方地址/);
    expect(text).toMatch(/联系人|法人/);
    expect(r.overview.substantive).toBeGreaterThan(0);
  });

  it("marks A-only and B-hint with notes", () => {
    const original = "共有条款\n原文独有免责段\n共有尾";
    const signed = "共有条款\n签回另开票约定\n共有尾";
    const r = explainDiffFromTexts(original, signed);
    // LCS may pair as conflict; also cover pure insert/delete
    const aOnly = explainDiffFromTexts("共有\n仅原文\n尾", "共有\n尾");
    expect(aOnly.spans.some((s) => s.severity === "a_only")).toBe(true);
    expect(aOnly.spans.find((s) => s.severity === "a_only")?.note).toMatch(
      /签回无此|原文/,
    );

    const bHint = explainDiffFromTexts("共有\n尾", "共有\n仅签回\n尾");
    expect(bHint.spans.some((s) => s.severity === "b_hint")).toBe(true);
    expect(bHint.spans.find((s) => s.severity === "b_hint")?.note).toMatch(
      /签回另有|原文缺失/,
    );

    expect(r.spans.every((s) => s.note.trim().length > 0)).toBe(true);
  });

  it("classifies whitespace-only churn as format", () => {
    const r = explainDiffFromTexts("甲方：甲公司", "甲方：  甲公司");
    expect(r.spans.length).toBeGreaterThan(0);
    expect(r.spans.every((s) => s.category === "format")).toBe(true);
    expect(r.overview.format).toBeGreaterThan(0);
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

  it("ensureSpanNotes fills empty AI notes from heuristic", () => {
    const heuristic = explainDiffFromTexts(
      "数量：64台",
      "数量：128台",
    );
    const filled = ensureSpanNotes(
      [
        {
          severity: "conflict",
          category: "substantive",
          aText: "数量：64台",
          bText: "数量：128台",
          note: "",
        },
      ],
      heuristic.spans,
    );
    expect(filled[0].note.trim().length).toBeGreaterThan(0);
    expect(filled[0].note).toMatch(/对照|签回|64|128/);
  });
});
