import { describe, expect, it } from "vitest";
import { buildDocGenDocx, buildDocGenDocxFileName } from "./docGenDocx";

describe("buildDocGenDocx", () => {
  it("renders a Chinese document as a zip-based .docx buffer", async () => {
    const buf = await buildDocGenDocx({
      title: "测试报价函",
      templateName: "报价函",
      bodyText: "您好，\n\n现货 4 卡，香港交货。\n\n此致",
    });
    expect(buf.byteLength).toBeGreaterThan(500);
    // ZIP / OOXML magic
    expect(buf.subarray(0, 2).toString("ascii")).toBe("PK");
  });

  it("sanitizes download file names", () => {
    expect(buildDocGenDocxFileName("报价 函 / 测试")).toBe("报价_函_测试.docx");
    expect(buildDocGenDocxFileName("")).toBe("document.docx");
  });
});
