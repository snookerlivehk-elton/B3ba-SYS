import { accessSync, constants } from "fs";
import path from "path";
import type { PackageTag } from "@prisma/client";
import type { SpecBomRow } from "@/lib/trading/specBom";
import { packageTagLabel } from "@/lib/trading/packageTag";
import {
  formatPriceRangeWan,
  formatSupplyFieldValue,
} from "@/lib/trading/supplyFields";
import {
  collectionFontFace,
  isCollectionFont,
  resolveCjkFontPath,
} from "./font";

/** Locked SPEC／BOM PDF supply (货源) master fields — labels match UI. */
export type SpecBomPdfSupplyMaster = {
  packageTag?: PackageTag | null;
  tradeLocations?: string[] | null;
  brand?: string | null;
  model?: string | null;
  /** 內存 (legacy NIC / nicLabel) */
  nicLabel?: string | null;
  quantityAvailable?: number | null;
  moq?: number | null;
  paymentMethods?: string[] | null;
  currency?: string | null;
  quoteMin?: number | null;
  quoteMax?: number | null;
  offlineCollect?: boolean | null;
  templateNote?: string | null;
};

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
  /** Supply master fields (货源 only). Omitted for 客源 until its PDF rules land. */
  supply?: SpecBomPdfSupplyMaster | null;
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

function dash(value: string | null | undefined): string {
  const t = (value ?? "").trim();
  return t && t !== "（空）" ? t : "—";
}

/** Build labeled supply lines for the PDF body (Chinese UI labels). */
export function buildSupplyMasterLines(
  supply: SpecBomPdfSupplyMaster,
): Array<{ label: string; value: string }> {
  const quote = formatPriceRangeWan(
    supply.quoteMin,
    supply.quoteMax,
    // Currency shown on its own row; keep 原单价（万） as range only.
    null,
  );
  return [
    {
      label: "套餐标签",
      value: dash(packageTagLabel(supply.packageTag ?? null) || null),
    },
    {
      label: "交易地点",
      value: dash(
        formatSupplyFieldValue("tradeLocations", supply.tradeLocations ?? []),
      ),
    },
    {
      label: "品牌",
      value: dash(formatSupplyFieldValue("brand", supply.brand ?? null)),
    },
    {
      label: "型号",
      value: dash(formatSupplyFieldValue("model", supply.model ?? null)),
    },
    {
      label: "內存",
      value: dash(formatSupplyFieldValue("nicLabel", supply.nicLabel ?? null)),
    },
    {
      label: "可售数量",
      value: dash(
        formatSupplyFieldValue(
          "quantityAvailable",
          supply.quantityAvailable ?? null,
        ),
      ),
    },
    {
      label: "MOQ",
      value: dash(formatSupplyFieldValue("moq", supply.moq ?? null)),
    },
    {
      label: "付款方式",
      value: dash(
        formatSupplyFieldValue("paymentMethods", supply.paymentMethods ?? []),
      ),
    },
    {
      label: "币种",
      value: dash(formatSupplyFieldValue("currency", supply.currency ?? null)),
    },
    {
      label: "原单价（万）",
      value: dash(quote),
    },
    {
      label: "可代收",
      value: dash(
        formatSupplyFieldValue("offlineCollect", supply.offlineCollect ?? null),
      ),
    },
    {
      label: "模版备注",
      value: dash(
        formatSupplyFieldValue("templateNote", supply.templateNote ?? null),
      ),
    },
  ];
}

type PdfKitDocument = InstanceType<typeof import("pdfkit")>;

/**
 * Server-generate SPEC／BOM PDF: VH systems header, title, party,
 * supply master fields (货源), PN/desc/qty table. No trailing 全文 dump.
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

    const ensureSpace = (need: number): void => {
      if (y + need > doc.page.height - MARGIN) {
        doc.addPage();
        y = MARGIN;
      }
    };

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
      ensureSpace(16);
      doc.text(line, MARGIN, y, { width: pageWidth });
      y = doc.y + 2;
    }
    y += 10;

    // —— Supply master fields (货源) ——
    if (input.supply) {
      ensureSpace(28);
      doc
        .fontSize(12)
        .fillColor("#0f172a")
        .text("货源信息", MARGIN, y, { width: pageWidth });
      y = doc.y + 8;

      const labelCol = Math.min(100, pageWidth * 0.28);
      const valueCol = pageWidth - labelCol;
      doc.fontSize(9);

      for (const row of buildSupplyMasterLines(input.supply)) {
        const hLabel = doc.heightOfString(row.label, { width: labelCol - 4 });
        const hValue = doc.heightOfString(row.value, { width: valueCol - 4 });
        const rowH = Math.max(hLabel, hValue, 12) + 4;
        ensureSpace(rowH + 2);
        doc.fillColor("#64748b").text(row.label, MARGIN, y, {
          width: labelCol - 4,
        });
        doc.fillColor("#1e293b").text(row.value, MARGIN + labelCol, y, {
          width: valueCol - 4,
        });
        y += rowH;
      }
      y += 10;
    }

    // —— PN / 描述 / 数量 table ——
    ensureSpace(40);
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

    const ensureTableSpace = (need: number): number => {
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

      y = ensureTableSpace(rowH + 2);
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
