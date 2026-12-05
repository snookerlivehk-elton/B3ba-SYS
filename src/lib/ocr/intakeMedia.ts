/**
 * Ephemeral create-form OCR helpers (images / PDF page images).
 * Never persists attachments — bytes live only for the OCR request.
 */

export const MAX_INTAKE_OCR_IMAGES = 12;
export const MAX_INTAKE_PDF_PAGES = 8;
/** Decoded image payload cap per part (4 MiB). */
export const MAX_INTAKE_OCR_IMAGE_BYTES = 4 * 1024 * 1024;
/** Raw upload file cap (10 MiB) — mirrors attachment limit. */
export const MAX_INTAKE_OCR_FILE_BYTES = 10 * 1024 * 1024;

export type IntakeOcrImageInput = {
  mimeType: string;
  /** Raw base64 (no data: URL prefix). */
  base64: string;
};

const IMAGE_MIME = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "image/gif",
  "image/bmp",
]);

export function isIntakeOcrImageMime(mime: string | null | undefined): boolean {
  if (!mime) return false;
  const m = mime.toLowerCase().split(";")[0]!.trim();
  if (IMAGE_MIME.has(m)) return true;
  return m.startsWith("image/");
}

export function isIntakeOcrPdfMime(mime: string | null | undefined): boolean {
  if (!mime) return false;
  return mime.toLowerCase().split(";")[0]!.trim() === "application/pdf";
}

export function isIntakeOcrFileMime(mime: string | null | undefined): boolean {
  return isIntakeOcrImageMime(mime) || isIntakeOcrPdfMime(mime);
}

export function normalizeIntakeImageMime(mime: string | null | undefined): string {
  const m = (mime || "image/png").toLowerCase().split(";")[0]!.trim();
  if (m === "image/jpg") return "image/jpeg";
  if (isIntakeOcrImageMime(m)) return m;
  return "image/png";
}

export function stripDataUrlBase64(raw: string): string {
  const t = raw.trim();
  const idx = t.indexOf("base64,");
  if (t.startsWith("data:") && idx >= 0) {
    return t.slice(idx + "base64,".length);
  }
  return t;
}

export type DecodeIntakeOcrImagesResult =
  | {
      ok: true;
      images: Array<{ mimeType: string; bytes: Buffer }>;
      notes: string[];
    }
  | { ok: false; error: string; notes: string[] };

/**
 * Validate + decode client image parts for ephemeral Vision OCR.
 * Rejects non-images, empty payloads, and oversize parts.
 */
export function decodeIntakeOcrImages(
  parts: IntakeOcrImageInput[],
): DecodeIntakeOcrImagesResult {
  const notes: string[] = [];
  if (!Array.isArray(parts) || parts.length === 0) {
    return { ok: false, error: "请先选择图片或 PDF 页图", notes };
  }
  if (parts.length > MAX_INTAKE_OCR_IMAGES) {
    return {
      ok: false,
      error: `一次最多识别 ${MAX_INTAKE_OCR_IMAGES} 张图（含 PDF 页）`,
      notes,
    };
  }

  const images: Array<{ mimeType: string; bytes: Buffer }> = [];
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i]!;
    const rawMime = String(part?.mimeType || "")
      .toLowerCase()
      .split(";")[0]!
      .trim();
    if (!isIntakeOcrImageMime(rawMime)) {
      return {
        ok: false,
        error: `第 ${i + 1} 项不是图片（请先将 PDF 转成页图）`,
        notes,
      };
    }
    const mime = normalizeIntakeImageMime(rawMime);
    const b64 = stripDataUrlBase64(String(part?.base64 || ""));
    if (!b64) {
      return { ok: false, error: `第 ${i + 1} 张图内容为空`, notes };
    }
    let bytes: Buffer;
    try {
      bytes = Buffer.from(b64, "base64");
    } catch {
      return { ok: false, error: `第 ${i + 1} 张图解码失败`, notes };
    }
    if (!bytes.byteLength) {
      return { ok: false, error: `第 ${i + 1} 张图内容为空`, notes };
    }
    if (bytes.byteLength > MAX_INTAKE_OCR_IMAGE_BYTES) {
      return {
        ok: false,
        error: `第 ${i + 1} 张图过大（上限 ${Math.round(MAX_INTAKE_OCR_IMAGE_BYTES / (1024 * 1024))}MB）`,
        notes,
      };
    }
    images.push({ mimeType: mime, bytes });
  }

  if (images.length > 1) {
    notes.push(`共 ${images.length} 张图／页将送 Vision OCR`);
  }
  return { ok: true, images, notes };
}

/** Join multi-page OCR chunks with a blank line; skip empties. */
export function joinOcrPageTexts(pages: string[]): string {
  return pages
    .map((t) => t.trim())
    .filter(Boolean)
    .join("\n\n");
}

/** Merge OCR text into an existing paste box without wiping user edits. */
export function mergeOcrIntoPaste(existing: string, ocrText: string): string {
  const ocr = ocrText.trim();
  if (!ocr) return existing;
  const prev = existing.trim();
  if (!prev) return ocr;
  return `${prev}\n\n${ocr}`;
}
