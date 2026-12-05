import { describe, expect, it } from "vitest";
import {
  makeSnippet,
  pickMatchedSnippet,
  sanitizeSearchQuery,
  searchHitTypeLabel,
} from "./globalSearch";

describe("sanitizeSearchQuery", () => {
  it("trims and collapses whitespace", () => {
    expect(sanitizeSearchQuery("  T4   现货  ")).toBe("T4 现货");
  });

  it("strips LIKE wildcards for literal ILIKE MVP", () => {
    expect(sanitizeSearchQuery("a%b_c\\d")).toBe("a b c d");
  });

  it("caps length", () => {
    expect(sanitizeSearchQuery("x".repeat(200)).length).toBe(120);
  });
});

describe("makeSnippet", () => {
  it("returns empty for blank text", () => {
    expect(makeSnippet("  ", "q")).toBe("");
  });

  it("wraps match with ellipsis", () => {
    const text = "前缀文字 ABCDEFGHIJKLMNOP 关键词在中间 XYZ结尾";
    const snip = makeSnippet(text, "关键词", 6);
    expect(snip).toContain("关键词");
    expect(snip.startsWith("…")).toBe(true);
    expect(snip.endsWith("…")).toBe(true);
  });

  it("is case-insensitive", () => {
    expect(makeSnippet("Hello WORLD here", "world")).toContain("WORLD");
  });

  it("falls back to leading text when no match", () => {
    const snip = makeSnippet("abcdefghijklmnop", "zzz", 4);
    expect(snip.startsWith("abcd")).toBe(true);
  });
});

describe("pickMatchedSnippet", () => {
  it("prefers the field that contains the query", () => {
    expect(
      pickMatchedSnippet(["标题无此", "备注里有 RTX4090 字样"], "RTX"),
    ).toContain("RTX4090");
  });

  it("falls back to first non-empty field", () => {
    expect(pickMatchedSnippet([null, "", "仅有标题"], "missing")).toContain(
      "仅有标题",
    );
  });
});

describe("searchHitTypeLabel", () => {
  it("labels known types", () => {
    expect(searchHitTypeLabel("supply")).toBe("货源");
    expect(searchHitTypeLabel("party")).toBe("联络人");
    expect(searchHitTypeLabel("contract")).toBe("合约文字");
    expect(searchHitTypeLabel("spec")).toBe("SPEC／BOM");
  });
});
