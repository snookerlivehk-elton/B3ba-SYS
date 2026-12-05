import { accessSync, constants } from "fs";
import path from "path";
import {
  collectionFontFace,
  isCollectionFont,
  resolveCjkFontPath,
} from "./font";

export type DocGenPdfInput = {
  brandName?: string;
  title: string;
  templateName: string;
  bodyText: string;
  generatedAt?: Date;
  logoPath?: string | null;
};

const MARGIN = 48;
const BRAND_DEFAULT = "VH systems";

function logoCandidate(explicit?: string | null): string | null {
  if (explicit) {
    try {
      accessSync(explicit, constants.R_OK);
      return explicit;
    } catch {
      /* fall through */
    }
  }
  const bundled = path.join(process.cwd(), "public", "vh-systems-logo.jpg");
  try {
    accessSync(bundled, constants.R_OK);
    return bundled;
  } catch {
    return null;
  }
}

function formatGeneratedAt(d: Date): string {
  return d.toLocaleString("zh-CN", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

type PdfKitDocument = InstanceType<typeof import("pdfkit")>;

/**
 * Plain-text document PDF with VH systems header (dynamic pdfkit import).
 */
export async function buildDocGenPdf(input: DocGenPdfInput): Promise<Buffer> {
  const { default: PDFDocument } = await import("pdfkit");
  const brand = input.brandName?.trim() || BRAND_DEFAULT;
  const generatedAt = input.generatedAt ?? new Date();
  const fontPath = resolveCjkFontPath();
  const logo = logoCandidate(input.logoPath);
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
      if (isCollectionFont(fontPath)) {
        doc.registerFont("CJK", fontPath, collectionFontFace(fontPath));
      } else {
        doc.registerFont("CJK", fontPath);
      }
      doc.font("CJK");
    } catch (e) {
      reject(e);
      return;
    }

    const pageWidth = doc.page.width - MARGIN * 2;
    let y = MARGIN;

    if (logo) {
      try {
        doc.image(logo, MARGIN, y, { height: 32 });
      } catch {
        /* skip */
      }
    }
    doc
      .fontSize(16)
      .fillColor("#0f172a")
      .text(brand, MARGIN + (logo ? 44 : 0), y + 4, {
        width: pageWidth - (logo ? 44 : 0),
      });
    y += 42;

    doc
      .moveTo(MARGIN, y)
      .lineTo(MARGIN + pageWidth, y)
      .strokeColor("#cbd5e1")
      .lineWidth(1)
      .stroke();
    y += 12;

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
