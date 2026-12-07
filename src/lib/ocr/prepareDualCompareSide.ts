/**
 * Browser helper for standalone dual-compare uploads.
 * Images／PDF → Vision page PNGs; plain text → paste; Word rejected with a clear tip.
 */

import {
  isIntakeOcrFileMime,
  isIntakeOcrImageMime,
  isIntakeOcrPdfMime,
  type IntakeOcrImageInput,
} from "./intakeMedia";
import { prepareIntakeOcrFiles } from "./prepareIntakeOcrFiles";

export type PreparedDualCompareSide = {
  images: IntakeOcrImageInput[];
  /** Text decoded from .txt／.md／.csv when present. */
  pasteFromFile: string;
  notes: string[];
};

function looksLikePlainText(file: File): boolean {
  const mime = (file.type || "").toLowerCase().split(";")[0]!.trim();
  if (mime.startsWith("text/")) return true;
  return /\.(txt|md|csv)$/i.test(file.name || "");
}

function looksLikeWord(file: File): boolean {
  const mime = (file.type || "").toLowerCase().split(";")[0]!.trim();
  if (
    mime === "application/msword" ||
    mime ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    return true;
  }
  return /\.(docx?)$/i.test(file.name || "");
}

function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error(`读取失败：${file.name}`));
    reader.onload = () => resolve(String(reader.result || ""));
    reader.readAsText(file);
  });
}

/**
 * Convert one dual-compare upload into OCR images and／or paste text.
 * Returns empty images＋paste when file is null.
 */
export async function prepareDualCompareSideFile(
  file: File | null | undefined,
): Promise<PreparedDualCompareSide> {
  if (!file || file.size <= 0) {
    return { images: [], pasteFromFile: "", notes: [] };
  }

  if (looksLikeWord(file)) {
    throw new Error(
      `${file.name || "Word 档案"}暂不支持直接 OCR：请导出为 PDF／图片，或贴上文字后重试`,
    );
  }

  if (looksLikePlainText(file)) {
    const pasteFromFile = (await readFileAsText(file)).trim();
    if (!pasteFromFile) {
      throw new Error(`${file.name || "文字档案"}内容为空`);
    }
    return {
      images: [],
      pasteFromFile,
      notes: [`已读取文字档案 ${file.name || ""}`.trim()],
    };
  }

  const mime = (file.type || "").toLowerCase();
  const looksPdf = isIntakeOcrPdfMime(mime) || /\.pdf$/i.test(file.name);
  const looksImage =
    isIntakeOcrImageMime(mime) ||
    /\.(png|jpe?g|webp|gif|bmp)$/i.test(file.name);

  if (!looksPdf && !looksImage && !isIntakeOcrFileMime(mime)) {
    throw new Error(
      `不支持的文件类型：${file.name || mime || "unknown"}（请上传图片／PDF／文字）`,
    );
  }

  const prepared = await prepareIntakeOcrFiles([file]);
  return {
    images: prepared.images,
    pasteFromFile: "",
    notes: prepared.notes,
  };
}
