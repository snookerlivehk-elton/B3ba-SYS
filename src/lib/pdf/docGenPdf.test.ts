import { describe, expect, it } from "vitest";
import { buildDocGenPdf } from "./docGenPdf";

describe("buildDocGenPdf", () => {
  it("renders a small Chinese document buffer", async () => {
    const buf = await buildDocGenPdf({
      title: "测试报价函",
      templateName: "报价函",
      bodyText: "您好，\n\n现货 4 卡，香港交货。\n\n此致",
    });
    expect(buf.byteLength).toBeGreaterThan(500);
    expect(buf.subarray(0, 4).toString("ascii")).toBe("%PDF");
  });
});
