import { describe, expect, it } from "vitest";
import { buildSpecBomPdf, buildSpecPdfFileName } from "./specBomPdf";
import { resolveCjkFontPath } from "./font";

describe("specBomPdf", () => {
  it("resolves a CJK font path", () => {
    const p = resolveCjkFontPath();
    expect(p.length).toBeGreaterThan(0);
  });

  it("builds a PDF buffer with Chinese header and PN table", async () => {
    const buf = await buildSpecBomPdf({
      brandName: "VH systems",
      title: "现货／Dell R760／香港",
      partyName: "测试供货商",
      subjectKindLabel: "货源",
      attachmentLabel: "BOM",
      rows: [
        { module: "CPU", description: "Intel Xeon", qty: "2" },
        { module: "内存", description: "64GB", qty: "8" },
      ],
      bodyText: "全文校对内容：含中文与 PN。",
      generatedAt: new Date("2026-12-05T09:00:00.000Z"),
    });
    expect(buf.slice(0, 5).toString("utf8")).toBe("%PDF-");
    expect(buf.length).toBeGreaterThan(1000);
  });

  it("builds a PDF when rows are empty (fulltext only)", async () => {
    const buf = await buildSpecBomPdf({
      title: "客源标题",
      partyName: "中介人甲",
      subjectKindLabel: "客源",
      attachmentLabel: "手贴规格",
      rows: [],
      bodyText: "仅全文，无表列。",
    });
    expect(buf.slice(0, 5).toString("utf8")).toBe("%PDF-");
  });

  it("sanitizes download file names", () => {
    expect(
      buildSpecPdfFileName({
        attachmentLabel: "Dell BOM / 规格表",
        versionId: "abcdef12-3456-7890",
      }),
    ).toMatch(/^Dell_BOM_规格表-abcdef12\.pdf$/);
  });
});
