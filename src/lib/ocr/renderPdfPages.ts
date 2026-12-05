/**
 * Browser-only: PDF → PNG data URLs (one per page) for Vision OCR.
 * Uses pdfjs-dist; never runs on the server.
 */

import {
  MAX_INTAKE_OCR_FILE_BYTES,
  MAX_INTAKE_PDF_PAGES,
  isIntakeOcrPdfMime,
} from "./intakeMedia";

export type PdfPageImage = {
  mimeType: "image/png";
  /** Raw base64 without data: prefix. */
  base64: string;
  page: number;
};

function assertBrowser() {
  if (typeof document === "undefined") {
    throw new Error("PDF 页渲染仅支持浏览器");
  }
}

/**
 * Render up to maxPages of a PDF File into PNG base64 parts.
 */
export async function renderPdfFileToPngParts(
  file: File,
  opts?: { maxPages?: number; scale?: number },
): Promise<{ images: PdfPageImage[]; notes: string[] }> {
  assertBrowser();
  const notes: string[] = [];
  const mime = file.type || "application/pdf";
  if (!isIntakeOcrPdfMime(mime) && !/\.pdf$/i.test(file.name || "")) {
    throw new Error(`不是 PDF：${file.name || mime}`);
  }
  if (file.size > MAX_INTAKE_OCR_FILE_BYTES) {
    throw new Error(
      `PDF 过大（上限 ${Math.round(MAX_INTAKE_OCR_FILE_BYTES / (1024 * 1024))}MB）`,
    );
  }

  const maxPages = opts?.maxPages ?? MAX_INTAKE_PDF_PAGES;
  const scale = opts?.scale ?? 1.5;

  const pdfjs = await import("pdfjs-dist");
  // Served from API route reading node_modules (not committed to /public).
  pdfjs.GlobalWorkerOptions.workerSrc = "/api/pdf-worker";

  const data = new Uint8Array(await file.arrayBuffer());
  const doc = await pdfjs.getDocument({ data }).promise;
  const pageCount = doc.numPages;
  const usePages = Math.min(pageCount, maxPages);
  if (pageCount > maxPages) {
    notes.push(`PDF 共 ${pageCount} 页，仅识别前 ${maxPages} 页`);
  } else {
    notes.push(`PDF ${file.name || ""}：${pageCount} 页`.trim());
  }

  const images: PdfPageImage[] = [];
  for (let pageNum = 1; pageNum <= usePages; pageNum++) {
    const page = await doc.getPage(pageNum);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("无法创建画布以渲染 PDF");
    await page.render({ canvasContext: ctx, viewport }).promise;
    const dataUrl = canvas.toDataURL("image/png");
    const base64 = dataUrl.replace(/^data:image\/png;base64,/, "");
    images.push({ mimeType: "image/png", base64, page: pageNum });
  }

  return { images, notes };
}
