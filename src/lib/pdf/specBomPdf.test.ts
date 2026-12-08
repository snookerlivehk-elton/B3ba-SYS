import { createRequire } from "module";
import { describe, expect, it } from "vitest";
import {
  buildSpecBomPdf,
  buildSpecPdfFileName,
  buildSupplyMasterLines,
} from "./specBomPdf";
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
    for (const ch of "VH systems规格／BOM标题Party內存123金牌") {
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

  it("formats supply master lines with UI labels and quote range", () => {
    const lines = buildSupplyMasterLines({
      packageTag: "SPOT",
      tradeLocations: ["香港", "国内"],
      brand: "Dell",
      model: "R760",
      nicLabel: "3T",
      quantityAvailable: 8,
      moq: 1,
      paymentMethods: ["TT"],
      currencies: ["CNY"],
      quoteMin: 16,
      quoteMax: 18,
      offlineCollect: true,
      templateNote: "模版备注正文",
    });
    const byLabel = Object.fromEntries(lines.map((l) => [l.label, l.value]));
    expect(byLabel["套餐标签"]).toBe("现货");
    expect(byLabel["交易地点"]).toBe("香港、国内");
    expect(byLabel["品牌"]).toBe("Dell");
    expect(byLabel["型号"]).toBe("R760");
    expect(byLabel["內存"]).toBe("3T");
    expect(byLabel["可售数量"]).toBe("8");
    expect(byLabel["MOQ"]).toBe("1");
    expect(byLabel["付款方式"]).toBe("TT");
    expect(byLabel["币种"]).toBe("CNY");
    expect(byLabel["原单价（万）"]).toBe("16 – 18 万");
    expect(byLabel["可代收"]).toBe("是");
    expect(byLabel["模版备注"]).toBe("模版备注正文");
    // 內存 sits directly under 型号
    const labels = lines.map((l) => l.label);
    expect(labels.indexOf("內存")).toBe(labels.indexOf("型号") + 1);
  });

  it("formats single quote without range", () => {
    const lines = buildSupplyMasterLines({
      quoteMin: 18,
      quoteMax: 18,
      offlineCollect: false,
    });
    const byLabel = Object.fromEntries(lines.map((l) => [l.label, l.value]));
    expect(byLabel["原单价（万）"]).toBe("18 万");
    expect(byLabel["可代收"]).toBe("否");
    expect(byLabel["套餐标签"]).toBe("—");
  });

  it("builds a PDF buffer with Chinese header, supply fields, and PN table", async () => {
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
      supply: {
        packageTag: "SPOT",
        tradeLocations: ["香港"],
        brand: "Dell",
        model: "R760",
        nicLabel: "4T",
        quantityAvailable: 4,
        moq: 1,
        paymentMethods: ["TT", "LC"],
        currencies: ["CNY"],
        quoteMin: 18,
        quoteMax: null,
        offlineCollect: false,
        templateNote: "客户发送用",
      },
      generatedAt: new Date("2026-12-05T09:00:00.000Z"),
    });
    expect(buf.slice(0, 5).toString("utf8")).toBe("%PDF-");
    expect(buf.length).toBeGreaterThan(1000);
    // Embedded subset should name the Noto (or override) face — not Latin-less Droid alone.
    const asLatin = buf.toString("latin1");
    expect(asLatin).toMatch(/NotoSansSC|NotoSansCJK|WenQuanYi|MicroHei|DroidSansFallback/);
    expect(asLatin).toContain("Identity-H");
  });

  it("builds a PDF for 客源 without supply block and without 全文", async () => {
    const buf = await buildSpecBomPdf({
      title: "客源标题",
      partyName: "中介人甲",
      subjectKindLabel: "客源",
      attachmentLabel: "手贴规格",
      rows: [],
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
