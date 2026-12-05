export type OcrPurpose = "contract" | "spec" | "intake" | "document";

export type OcrImagePart = {
  bytes: Buffer | Uint8Array;
  mimeType: string;
};

export type OcrInput = {
  /** File bytes when available (single image). */
  bytes?: Buffer | Uint8Array | null;
  mimeType?: string | null;
  fileName?: string | null;
  /** Optional hint / paste already provided by user. */
  hintText?: string | null;
  /** Prompt flavour — create-form intake vs detail contract/SPEC. */
  purpose?: OcrPurpose;
  /** Extra page/images (PDF pages or multi-select). */
  images?: OcrImagePart[];
};

export type OcrResult = {
  text: string;
  provider: "stub" | "openrouter-vision" | "paste";
  degraded: boolean;
  note?: string;
};

export interface OcrProvider {
  extract(input: OcrInput): Promise<OcrResult>;
}

export function collectOcrImageParts(input: OcrInput): OcrImagePart[] {
  const parts: OcrImagePart[] = [];
  if (input.bytes && input.bytes.byteLength > 0) {
    const mime = input.mimeType || "image/png";
    if (mime.startsWith("image/")) {
      parts.push({ bytes: input.bytes, mimeType: mime });
    }
  }
  for (const img of input.images || []) {
    if (!img?.bytes || img.bytes.byteLength <= 0) continue;
    const mime = img.mimeType || "image/png";
    if (!mime.startsWith("image/")) continue;
    parts.push({ bytes: img.bytes, mimeType: mime });
  }
  return parts;
}

export function ocrPromptForPurpose(purpose: OcrPurpose | undefined): string {
  switch (purpose) {
    case "intake":
      return (
        "Extract all readable trading inquiry / offer / market text from these document images. " +
        "Return plain text only, preserving line breaks and numbers/currency. " +
        "Include brand, model, prices, quantities, payment terms, locations when visible. " +
        "If unreadable, say so briefly."
      );
    case "spec":
      return (
        "Extract all readable SPEC／BOM text from this document image. " +
        "Return plain text only, preserving line breaks and table-like structure. " +
        "If unreadable, say so briefly."
      );
    case "document":
      return (
        "Extract all readable business document text from these images (letters, quotes, notes, emails). " +
        "Return plain text only, preserving line breaks, numbers, and party names. " +
        "If unreadable, say so briefly."
      );
    case "contract":
    default:
      return (
        "Extract all readable contract text from this document image. " +
        "Return plain text only, preserving line breaks. If unreadable, say so briefly."
      );
  }
}
