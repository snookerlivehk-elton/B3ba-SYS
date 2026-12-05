import { describe, expect, it } from "vitest";
import {
  DEFAULT_DOC_TEMPLATES,
  suggestTitleFromBrief,
} from "./docTemplates";

describe("docTemplates", () => {
  it("ships at least four default templates", () => {
    expect(DEFAULT_DOC_TEMPLATES.length).toBeGreaterThanOrEqual(4);
    const codes = new Set(DEFAULT_DOC_TEMPLATES.map((t) => t.code));
    expect(codes.has("quote_letter")).toBe(true);
  });

  it("suggestTitleFromBrief truncates long briefs", () => {
    const long = "甲".repeat(50);
    const title = suggestTitleFromBrief("报价函", long);
    expect(title.startsWith("报价函 · ")).toBe(true);
    expect(title.endsWith("…")).toBe(true);
  });
});
