import { createRequire } from "module";
import { describe, expect, it } from "vitest";
import { buildSpecBomPdf, buildSpecPdfFileName } from "./specBomPdf";
import {
  collectionFontFace,
  isCollectionFont,
  resolveCjkFontPath,
} from "./font";

const require = createRequire(import.meta.url);
const fontkit = require("fontkit") as {
  openSync: (path: string) => {
    hasGlyphForCodePoint: (codePoint: number) => boolean;
  };
};

describe("specBomPdf", () => {
  it("resolves a CJK font path with Latin + CJK glyphs", () => {
    const p = resolveCjkFontPath();
    expect(p.length).toBeGreaterThan(0);
    expect(p).toMatch(/NotoSansSC-Regular\.otf$/);
    const font = fontkit.openSync(p);
    // Regression: DroidSansFallback lacked ASCII → tofu for VH / PN / digits.
    for (const ch of "VH systems规格／BOM标题Party内存123金牌") {
      expect(
        font.hasGlyphForCodePoint(ch.codePointAt(0)!),
        `missing glyph for ${JSON.stringify(ch)} in ${p}`,
      ).toBe(true);
    }
  });

  it("picks TTC face names for Noto and WenQuanYi", () => {
    expect(isCollectionFont("/x/NotoSansCJK-Regular.ttc")).toBe(true);
    expect(isCollectionFont("/x/NotoSansSC-Regular.otf")).toBe(false);
    expect(collectionFontFace("/usr/share/fonts/noto-cjk/NotoSansCJK-Regular.ttc")).toBe(
      "Noto Sans CJK SC",
    );
    expect(collectionFontFace("/usr/share/fonts/truetype/wqy/wqy-microhei.ttc")).toBe(
      "WenQuanYi Micro Hei",
    );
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
    // Embedded subset should name the Noto (or override) face — not Latin-less Droid alone.
    const asLatin = buf.toString("latin1");
    expect(asLatin).toMatch(/NotoSansSC|NotoSansCJK|WenQuanYi|MicroHei|DroidSansFallback/);
    expect(asLatin).toContain("Identity-H");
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
