import { describe, expect, it } from "vitest";
import {
  formatDocSkillFewShots,
  resolveDocSkillFewShotN,
  resolveDocSkillSnippetMaxChars,
  truncateSkillBody,
} from "./docSkillExamples";

describe("docSkillExamples", () => {
  it("resolveDocSkillFewShotN defaults and clamps", () => {
    expect(resolveDocSkillFewShotN(undefined)).toBe(3);
    expect(resolveDocSkillFewShotN("")).toBe(3);
    expect(resolveDocSkillFewShotN("0")).toBe(3);
    expect(resolveDocSkillFewShotN("-1")).toBe(3);
    expect(resolveDocSkillFewShotN("5")).toBe(5);
    expect(resolveDocSkillFewShotN("99")).toBe(10);
  });

  it("resolveDocSkillSnippetMaxChars defaults and clamps", () => {
    expect(resolveDocSkillSnippetMaxChars(undefined)).toBe(2400);
    expect(resolveDocSkillSnippetMaxChars("100")).toBe(2400);
    expect(resolveDocSkillSnippetMaxChars("800")).toBe(800);
    expect(resolveDocSkillSnippetMaxChars("99999")).toBe(12000);
  });

  it("truncateSkillBody truncates with marker", () => {
    const long = "甲".repeat(50);
    const out = truncateSkillBody(long, 20);
    expect(out.length).toBeLessThan(long.length);
    expect(out).toContain("（截断）");
  });

  it("formatDocSkillFewShots empty → empty string", () => {
    expect(formatDocSkillFewShots([])).toBe("");
  });

  it("formatDocSkillFewShots includes title brief and body", () => {
    const text = formatDocSkillFewShots(
      [
        {
          id: "a",
          title: "报价样例A",
          briefText: "8卡现货",
          bodyText: "敬启者：现报价如下…",
          createdAt: new Date("2026-12-05T00:00:00Z"),
        },
        {
          id: "b",
          title: null,
          briefText: null,
          bodyText: "第二份定稿正文",
          createdAt: new Date("2026-12-04T00:00:00Z"),
        },
      ],
      2400,
    );
    expect(text).toContain("few-shot");
    expect(text).toContain("报价样例A");
    expect(text).toContain("8卡现货");
    expect(text).toContain("敬启者");
    expect(text).toContain("样例 2");
    expect(text).toContain("第二份定稿正文");
  });
});
