import { describe, expect, it } from "vitest";
import { StubOcrProvider } from "./stub";
import { getOcrProvider } from "./index";

describe("StubOcrProvider", () => {
  it("uses paste when provided", async () => {
    const r = await new StubOcrProvider().extract({
      hintText: "贴上的合约",
    });
    expect(r.text).toBe("贴上的合约");
    expect(r.degraded).toBe(true);
    expect(r.provider).toBe("paste");
  });

  it("returns empty note when no paste (not false OCR 未配置)", async () => {
    const r = await new StubOcrProvider().extract({});
    expect(r.text).toBe("");
    expect(r.note).toMatch(/无可用文字|贴上/);
    expect(r.note || "").not.toMatch(/OCR 未配置/);
  });

  it("spec purpose uses SPEC／BOM empty note", async () => {
    const r = await new StubOcrProvider().extract({ purpose: "spec" });
    expect(r.note || "").toMatch(/SPEC|BOM|规格/i);
    expect(r.note || "").not.toMatch(/OCR 未配置/);
  });

  it("intake purpose uses paste-friendly empty note", async () => {
    const r = await new StubOcrProvider().extract({ purpose: "intake" });
    expect(r.text).toBe("");
    expect(r.note).toMatch(/盘口|询价/);
    expect(r.note || "").not.toMatch(/OCR 未配置/);
  });

  it("getOcrProvider never throws without keys", async () => {
    const prev = process.env.OPENROUTER_API_KEY;
    delete process.env.OPENROUTER_API_KEY;
    const provider = getOcrProvider();
    const r = await provider.extract({ hintText: "ok" });
    expect(r.text).toBe("ok");
    if (prev !== undefined) process.env.OPENROUTER_API_KEY = prev;
  });
});
