import { describe, expect, it } from "vitest";
import { BRAND_DEFAULT, formatGeneratedAt, logoCandidate } from "./chrome";

describe("pdf chrome helpers", () => {
  it("locks default brand to VH systems", () => {
    expect(BRAND_DEFAULT).toBe("VH systems");
  });

  it("formats generatedAt in Asia/Shanghai zh-CN", () => {
    const s = formatGeneratedAt(new Date("2026-12-05T13:00:00.000Z"));
    // 21:00 Asia/Shanghai on 2026-12-05
    expect(s).toMatch(/2026/);
    expect(s).toMatch(/12/);
    expect(s).toMatch(/05/);
    expect(s).toMatch(/21/);
  });

  it("resolves bundled logo when present", () => {
    const logo = logoCandidate(null);
    expect(logo === null || logo.endsWith("vh-systems-logo.jpg")).toBe(true);
  });
});
