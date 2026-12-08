import { describe, expect, it } from "vitest";
import {
  contentDispositionForFile,
  withFileInlineParam,
} from "./contentDisposition";

describe("contentDispositionForFile", () => {
  it("builds attachment disposition with UTF-8 filename*", () => {
    expect(contentDispositionForFile("报价.pdf", "attachment")).toBe(
      "attachment; filename*=UTF-8''%E6%8A%A5%E4%BB%B7.pdf",
    );
  });

  it("builds inline disposition", () => {
    expect(contentDispositionForFile("a.pdf", "inline")).toBe(
      "inline; filename*=UTF-8''a.pdf",
    );
  });

  it("strips path segments from fileName", () => {
    expect(
      contentDispositionForFile("doc-gen/id/x.pdf", "attachment"),
    ).toBe("attachment; filename*=UTF-8''x.pdf");
  });
});

describe("withFileInlineParam", () => {
  it("adds inline=1 for same-origin file URLs", () => {
    expect(withFileInlineParam("/api/files/doc-gen/a.pdf", true)).toBe(
      "/api/files/doc-gen/a.pdf?inline=1",
    );
  });

  it("removes inline for download URLs", () => {
    expect(
      withFileInlineParam("/api/files/doc-gen/a.pdf?inline=1&x=1", false),
    ).toBe("/api/files/doc-gen/a.pdf?x=1");
  });

  it("leaves absolute OSS URLs unchanged", () => {
    const oss = "https://bucket.oss-cn-hangzhou.aliyuncs.com/k.pdf";
    expect(withFileInlineParam(oss, true)).toBe(oss);
  });
});
