import { describe, expect, it } from "vitest";
import { matchesFuzzyKeywords } from "./dealSearch";

describe("matchesFuzzyKeywords", () => {
  it("matches empty query", () => {
    expect(matchesFuzzyKeywords("甲公司 H100", "")).toBe(true);
  });

  it("requires every token", () => {
    expect(matchesFuzzyKeywords("甲公司 H100 实客", "甲 H100")).toBe(true);
    expect(matchesFuzzyKeywords("甲公司 H100 实客", "乙 H100")).toBe(false);
  });

  it("splits on CJK punctuation and spaces", () => {
    expect(matchesFuzzyKeywords("深圳 甲公司", "深圳，甲")).toBe(true);
  });
});
