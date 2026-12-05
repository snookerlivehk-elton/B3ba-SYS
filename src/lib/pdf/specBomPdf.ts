import { accessSync, constants } from "fs";
import path from "path";
import type { SpecBomRow } from "@/lib/trading/specBom";
import { isCollectionFont, resolveCjkFontPath } from "./font";

export type SpecBomPdfInput = {
  /** Display brand in header — locked: VH systems */
  brandName?: string;
  /** Offer / lead title */
  title: string;
  /** Party (供货商／中介人) name */
  partyName: string;
  /** 货源 or 客源 */
  subjectKindLabel: string;
  /** Attachment / extract label */
  attachmentLabel: string;
  rows: SpecBomRow[];
  bodyText: string;
  generatedAt?: Date;
  logoPath?: string | null;
};

const MARGIN = 40;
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
 * Server-generate SPEC／BOM PDF: VH systems header, title, party, PN/desc/qty table, full text.
 *
 * pdfkit is loaded only here (dynamic import) so Turbopack never evaluates it at
 * module graph time for unrelated server actions.
 */
export async function buildSpecBomPdf(input: SpecBomPdfInput): Promise<Buffer> {
  const { default: PDFDocument } = await import("pdfkit");
  const brand = input.brandName?.trim() || BRAND_DEFAULT;
  const generatedAt = input.generatedAt ?? new Date();
  const fontPath = resolveCjkFontPath();
  const logo = logoCandidate(input.logoPath);

  return new Promise((resolve, reject) => {
    const doc: PdfKitDocument = new PDFDocument({
      size: "A4",
      margin: MARGIN,
      info: {
        Title: `${input.attachmentLabel || input.title} · 规格／BOM`,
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
        // WenQuanYi Micro Hei is the usual face name in wqy-microhei.ttc
        doc.registerFont("CJK", fontPath, "WenQuanYi Micro Hei");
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

    // —— Header ——
    if (logo) {
      try {
        doc.image(logo, MARGIN, y, { height: 36 });
      } catch {
        /* skip broken logo */
      }
    }
    doc
      .fontSize(18)
      .fillColor("#0f172a")
      .text(brand, MARGIN + (logo ? 48 : 0), y + 6, {
        width: pageWidth - (logo ? 48 : 0),
        align: logo ? "left" : "left",
      });
    y += 48;

    doc
      .moveTo(MARGIN, y)
      .lineTo(MARGIN + pageWidth, y)
      .strokeColor("#cbd5e1")
      .lineWidth(1)
      .stroke();
    y += 14;

    doc
      .fontSize(14)
      .fillColor("#0f172a")
      .text("规格／BOM", MARGIN, y, { width: pageWidth });
    y = doc.y + 8;

    doc.fontSize(10).fillColor("#334155");
    const metaLines = [
      `标题：${input.title || "—"}`,
      `Party：${input.partyName || "—"}`,
      `类型：${input.subjectKindLabel}`,
      `附件：${input.attachmentLabel || "—"}`,
      `生成：${formatGeneratedAt(generatedAt)}（Asia/Shanghai）`,
    ];
    for (const line of metaLines) {
      doc.text(line, MARGIN, y, { width: pageWidth });
      y = doc.y + 2;
    }
    y += 10;

    // —— PN / 描述 / 数量 table ——
    doc
      .fontSize(12)
      .fillColor("#0f172a")
      .text("表列（PN／描述／数量）", MARGIN, y, { width: pageWidth });
    y = doc.y + 8;

    const colPn = pageWidth * 0.22;
    const colDesc = pageWidth * 0.58;
    const colQty = pageWidth * 0.2;
    const rowPad = 6;

    const drawHeaderRow = (top: number): number => {
      const h = 22;
      doc.rect(MARGIN, top, pageWidth, h).fill("#f1f5f9");
      doc.fillColor("#0f172a").fontSize(9);
      doc.text("PN", MARGIN + rowPad, top + 6, { width: colPn - rowPad * 2 });
      doc.text("描述", MARGIN + colPn + rowPad, top + 6, {
        width: colDesc - rowPad * 2,
      });
      doc.text("数量", MARGIN + colPn + colDesc + rowPad, top + 6, {
        width: colQty - rowPad * 2,
        align: "right",
      });
      return top + h;
    };

    const ensureSpace = (need: number): number => {
      if (y + need > doc.page.height - MARGIN) {
        doc.addPage();
        y = MARGIN;
        y = drawHeaderRow(y);
      }
      return y;
    };

    y = drawHeaderRow(y);

    const rows =
      input.rows.length > 0
        ? input.rows
        : [{ module: "—", description: "（无结构化表列）", qty: "" }];

    for (const row of rows) {
      const pn = row.module || "—";
      const desc = row.description || "—";
      const qty = row.qty || "—";
      doc.fontSize(9).fillColor("#1e293b");
      const hPn = doc.heightOfString(pn, { width: colPn - rowPad * 2 });
      const hDesc = doc.heightOfString(desc, { width: colDesc - rowPad * 2 });
      const hQty = doc.heightOfString(qty, { width: colQty - rowPad * 2 });
      const rowH = Math.max(hPn, hDesc, hQty, 14) + rowPad * 2;

      y = ensureSpace(rowH + 2);
      doc
        .moveTo(MARGIN, y + rowH)
        .lineTo(MARGIN + pageWidth, y + rowH)
        .strokeColor("#e2e8f0")
        .lineWidth(0.5)
        .stroke();
      doc.text(pn, MARGIN + rowPad, y + rowPad, {
        width: colPn - rowPad * 2,
      });
      doc.text(desc, MARGIN + colPn + rowPad, y + rowPad, {
        width: colDesc - rowPad * 2,
      });
      doc.text(qty, MARGIN + colPn + colDesc + rowPad, y + rowPad, {
        width: colQty - rowPad * 2,
        align: "right",
      });
      y += rowH;
    }

    y += 16;
    if (y > doc.page.height - MARGIN - 80) {
      doc.addPage();
      y = MARGIN;
    }

    doc
      .fontSize(12)
      .fillColor("#0f172a")
      .text("全文", MARGIN, y, { width: pageWidth });
    y = doc.y + 6;

    const body = (input.bodyText || "").trim() || "（无全文）";
    doc.fontSize(9).fillColor("#334155");
    doc.text(body, MARGIN, y, {
      width: pageWidth,
      align: "left",
      lineGap: 2,
    });

    doc
      .fontSize(8)
      .fillColor("#94a3b8")
      .text(`— ${brand} · 规格／BOM 导出 —`, MARGIN, doc.page.height - MARGIN + 8, {
        width: pageWidth,
        align: "center",
      });

    doc.end();
  });
}

/** Safe download file name for OSS / Content-Disposition. */
export function buildSpecPdfFileName(args: {
  attachmentLabel: string;
  versionId: string;
}): string {
  const base = (args.attachmentLabel || "spec-bom")
    .replace(/[^\w.\-()\u4e00-\u9fff]+/g, "_")
    .slice(0, 80);
  const short = args.versionId.replace(/-/g, "").slice(0, 8);
  return `${base || "spec-bom"}-${short}.pdf`;
}
