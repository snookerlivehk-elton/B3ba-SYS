import { accessSync, constants } from "fs";
import path from "path";
import {
  collectionFontFace,
  isCollectionFont,
  resolveCjkFontPath,
} from "./font";

/** Locked display brand for PDF／docx chrome. */
export const BRAND_DEFAULT = "VH systems";

type PdfKitDocument = InstanceType<typeof import("pdfkit")>;

/** Resolve logo path: explicit override, else bundled public asset. */
export function logoCandidate(explicit?: string | null): string | null {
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

/** Asia/Shanghai wall-clock string for PDF／docx “生成” lines. */
export function formatGeneratedAt(d: Date): string {
  return d.toLocaleString("zh-CN", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Register and select the CJK font on a PDFKit document. */
export function registerCjkFont(doc: PdfKitDocument, fontPath?: string): string {
  const resolved = fontPath ?? resolveCjkFontPath();
  if (isCollectionFont(resolved)) {
    doc.registerFont("CJK", resolved, collectionFontFace(resolved));
  } else {
    doc.registerFont("CJK", resolved);
  }
  doc.font("CJK");
  return resolved;
}

export type BrandChromeOptions = {
  brand: string;
  margin: number;
  logoPath?: string | null;
  /** Logo image height in points (default 32). */
  logoHeight?: number;
  /** Brand name font size (default 16). */
  brandFontSize?: number;
  /** Horizontal offset for brand text when a logo is drawn (default logoHeight + 12). */
  brandTextXOffset?: number;
  /** Extra y offset for brand text within the header row (default 4). */
  brandTextYOffset?: number;
  /** Vertical space reserved for the logo／brand row (default logoHeight + 10). */
  headerRowHeight?: number;
  /** Space after the separator line before content (default 12). */
  afterRuleGap?: number;
};

/**
 * Draw VH systems logo + brand + hairline rule. Returns the y cursor below the rule.
 */
export function drawBrandChrome(
  doc: PdfKitDocument,
  yStart: number,
  opts: BrandChromeOptions,
): number {
  const pageWidth = doc.page.width - opts.margin * 2;
  const logoHeight = opts.logoHeight ?? 32;
  const brandFontSize = opts.brandFontSize ?? 16;
  const brandTextYOffset = opts.brandTextYOffset ?? 4;
  const headerRowHeight = opts.headerRowHeight ?? logoHeight + 10;
  const afterRuleGap = opts.afterRuleGap ?? 12;
  const logo = logoCandidate(opts.logoPath);

  let y = yStart;
  let logoOffset = 0;

  if (logo) {
    try {
      doc.image(logo, opts.margin, y, { height: logoHeight });
      logoOffset = opts.brandTextXOffset ?? logoHeight + 12;
    } catch {
      /* skip broken logo */
    }
  }

  doc
    .fontSize(brandFontSize)
    .fillColor("#0f172a")
    .text(opts.brand, opts.margin + logoOffset, y + brandTextYOffset, {
      width: pageWidth - logoOffset,
    });
  y += headerRowHeight;

  doc
    .moveTo(opts.margin, y)
    .lineTo(opts.margin + pageWidth, y)
    .strokeColor("#cbd5e1")
    .lineWidth(1)
    .stroke();
  y += afterRuleGap;

  return y;
}
