import { describe, expect, it } from "vitest";
import { extractSpecBom } from "./specExtract";

describe("extractSpecBom degrade", () => {
  it("returns empty on blank input", async () => {
    const r = await extractSpecBom({ rawText: "  " });
    expect(r.skipped).toBe(true);
    expect(r.skipReason).toBe("empty");
    expect(r.rows).toEqual([]);
  });

  it("passthrough without OpenRouter key", async () => {
    const prev = process.env.OPENROUTER_API_KEY;
    delete process.env.OPENROUTER_API_KEY;
    try {
      const r = await extractSpecBom({
        rawText: "CPU | Intel 6776P | 2",
      });
      expect(r.skipped).toBe(true);
      expect(r.skipReason).toBe("no_openrouter");
      expect(r.text).toContain("CPU");
      expect(r.rows).toEqual([]);
    } finally {
      if (prev !== undefined) process.env.OPENROUTER_API_KEY = prev;
    }
  });
});
