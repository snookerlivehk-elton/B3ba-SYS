import {
  BRAND_DEFAULT,
  drawBrandChrome,
  formatGeneratedAt,
  registerCjkFont,
} from "./chrome";

export type DocGenPdfInput = {
  brandName?: string;
  title: string;
  templateName: string;
  bodyText: string;
  generatedAt?: Date;
  logoPath?: string | null;
};

const MARGIN = 48;

type PdfKitDocument = InstanceType<typeof import("pdfkit")>;

/**
 * Plain-text document PDF with VH systems header (dynamic pdfkit import).
 */
export async function buildDocGenPdf(input: DocGenPdfInput): Promise<Buffer> {
  const { default: PDFDocument } = await import("pdfkit");
  const brand = input.brandName?.trim() || BRAND_DEFAULT;
  const generatedAt = input.generatedAt ?? new Date();
  const body = (input.bodyText || "").trim() || "（空）";

  return new Promise((resolve, reject) => {
    const doc: PdfKitDocument = new PDFDocument({
      size: "A4",
      margin: MARGIN,
      info: {
        Title: input.title || input.templateName,
        Author: brand,
        Creator: brand,
      },
    });

    const chunks: Buffer[] = [];
    doc.on("data", (c: Buffer) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    try {
      registerCjkFont(doc);
    } catch (e) {
      reject(e);
      return;
    }

    const pageWidth = doc.page.width - MARGIN * 2;
    let y = drawBrandChrome(doc, MARGIN, {
      brand,
      margin: MARGIN,
      logoPath: input.logoPath,
      logoHeight: 32,
      brandFontSize: 16,
      brandTextXOffset: 44,
      brandTextYOffset: 4,
      headerRowHeight: 42,
      afterRuleGap: 12,
    });

    doc
      .fontSize(13)
      .fillColor("#0f172a")
      .text(input.title || input.templateName, MARGIN, y, { width: pageWidth });
    y = doc.y + 4;

    doc
      .fontSize(9)
      .fillColor("#64748b")
      .text(
        `种类：${input.templateName} · 生成：${formatGeneratedAt(generatedAt)}（Asia/Shanghai）`,
        MARGIN,
        y,
        { width: pageWidth },
      );
    y = doc.y + 14;

    doc.fontSize(11).fillColor("#1e293b");
    doc.text(body, MARGIN, y, {
      width: pageWidth,
      align: "left",
      lineGap: 4,
    });

    doc.end();
  });
}
