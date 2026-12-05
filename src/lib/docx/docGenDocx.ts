import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  TextRun,
  convertInchesToTwip,
} from "docx";

export type DocGenDocxInput = {
  brandName?: string;
  title: string;
  templateName: string;
  bodyText: string;
  generatedAt?: Date;
};

const BRAND_DEFAULT = "VH systems";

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

function bodyParagraphs(bodyText: string): Paragraph[] {
  const raw = (bodyText || "").replace(/\r\n/g, "\n").trim() || "（空）";
  const lines = raw.split("\n");
  return lines.map(
    (line) =>
      new Paragraph({
        spacing: { after: 120, line: 276 },
        children: [
          new TextRun({
            text: line.length ? line : " ",
            font: "Microsoft YaHei",
            size: 22, // 11pt
          }),
        ],
      }),
  );
}

/**
 * Plain-text AI document as editable Word (.docx) via the `docx` library.
 */
export async function buildDocGenDocx(input: DocGenDocxInput): Promise<Buffer> {
  const brand = input.brandName?.trim() || BRAND_DEFAULT;
  const generatedAt = input.generatedAt ?? new Date();
  const title = input.title?.trim() || input.templateName;

  const doc = new Document({
    creator: brand,
    title,
    description: `${input.templateName} · VH systems`,
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: convertInchesToTwip(0.7),
              bottom: convertInchesToTwip(0.7),
              left: convertInchesToTwip(0.75),
              right: convertInchesToTwip(0.75),
            },
          },
        },
        children: [
          new Paragraph({
            spacing: { after: 80 },
            children: [
              new TextRun({
                text: brand,
                bold: true,
                font: "Microsoft YaHei",
                size: 28,
                color: "0F172A",
              }),
            ],
          }),
          new Paragraph({
            border: {
              bottom: {
                style: BorderStyle.SINGLE,
                size: 6,
                color: "CBD5E1",
                space: 8,
              },
            },
            spacing: { after: 200 },
            children: [],
          }),
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            spacing: { after: 80 },
            children: [
              new TextRun({
                text: title,
                bold: true,
                font: "Microsoft YaHei",
                size: 26,
                color: "0F172A",
              }),
            ],
          }),
          new Paragraph({
            spacing: { after: 280 },
            children: [
              new TextRun({
                text: `种类：${input.templateName} · 生成：${formatGeneratedAt(generatedAt)}（Asia/Shanghai）`,
                font: "Microsoft YaHei",
                size: 18,
                color: "64748B",
              }),
            ],
          }),
          ...bodyParagraphs(input.bodyText),
          new Paragraph({
            alignment: AlignmentType.LEFT,
            spacing: { before: 200 },
            children: [],
          }),
        ],
      },
    ],
  });

  const buf = await Packer.toBuffer(doc);
  return Buffer.from(buf);
}

export function buildDocGenDocxFileName(title: string): string {
  const safe = title.replace(/[^\w.\-()\u4e00-\u9fff]+/g, "_").slice(0, 80);
  return `${safe || "document"}.docx`;
}
