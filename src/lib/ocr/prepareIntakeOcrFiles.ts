/**
 * Browser helper: FileList → Vision OCR image parts (PDF → page PNGs).
 */

import {
  MAX_INTAKE_OCR_FILE_BYTES,
  MAX_INTAKE_OCR_IMAGES,
  MAX_INTAKE_PDF_PAGES,
  isIntakeOcrFileMime,
  isIntakeOcrImageMime,
  isIntakeOcrPdfMime,
  normalizeIntakeImageMime,
  type IntakeOcrImageInput,
} from "./intakeMedia";
import { renderPdfFileToPngParts } from "./renderPdfPages";

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error(`读取失败：${file.name}`));
    reader.onload = () => {
      const result = String(reader.result || "");
      const idx = result.indexOf("base64,");
      resolve(idx >= 0 ? result.slice(idx + "base64,".length) : result);
    };
    reader.readAsDataURL(file);
  });
}

export type PreparedIntakeOcr = {
  images: IntakeOcrImageInput[];
  notes: string[];
};

/**
 * Convert user-selected images／PDFs into ephemeral image parts for OCR.
 * Does not upload to object storage.
 */
export async function prepareIntakeOcrFiles(
  files: File[],
): Promise<PreparedIntakeOcr> {
  if (!files.length) {
    throw new Error("请选择图片或 PDF");
  }

  const images: IntakeOcrImageInput[] = [];
  const notes: string[] = [];

  for (const file of files) {
    const mime = (file.type || "").toLowerCase();
    const looksPdf = isIntakeOcrPdfMime(mime) || /\.pdf$/i.test(file.name);
    const looksImage =
      isIntakeOcrImageMime(mime) ||
      /\.(png|jpe?g|webp|gif|bmp)$/i.test(file.name);

    if (!looksPdf && !looksImage && !isIntakeOcrFileMime(mime)) {
      throw new Error(`不支持的文件类型：${file.name || mime || "unknown"}`);
    }
    if (file.size > MAX_INTAKE_OCR_FILE_BYTES) {
      throw new Error(
        `${file.name} 过大（上限 ${Math.round(MAX_INTAKE_OCR_FILE_BYTES / (1024 * 1024))}MB）`,
      );
    }

    if (looksPdf) {
      const rendered = await renderPdfFileToPngParts(file, {
        maxPages: MAX_INTAKE_PDF_PAGES,
      });
      notes.push(...rendered.notes);
      for (const page of rendered.images) {
        if (images.length >= MAX_INTAKE_OCR_IMAGES) {
          notes.push(`已达 ${MAX_INTAKE_OCR_IMAGES} 张上限，其余页跳过`);
          break;
        }
        images.push({ mimeType: page.mimeType, base64: page.base64 });
      }
    } else {
      if (images.length >= MAX_INTAKE_OCR_IMAGES) {
        notes.push(`已达 ${MAX_INTAKE_OCR_IMAGES} 张上限，其余文件跳过`);
        break;
      }
      const base64 = await fileToBase64(file);
      images.push({
        mimeType: normalizeIntakeImageMime(mime || "image/png"),
        base64,
      });
    }

    if (images.length >= MAX_INTAKE_OCR_IMAGES) break;
  }

  if (!images.length) {
    throw new Error("未能从所选文件生成可识别图片");
  }

  notes.push(`准备识别 ${images.length} 张图（仅 OCR，不存附件）`);
  return { images, notes };
}
