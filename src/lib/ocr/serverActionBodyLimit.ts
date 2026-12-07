/**
 * Client-side mirror of next.config.ts
 * `experimental.serverActions.bodySizeLimit` ("20mb").
 * Dual-compare posts rasterized PDF page PNGs as base64 JSON — default 1MB is too small.
 */
export const SERVER_ACTIONS_BODY_SIZE_LIMIT = "20mb" as const;
export const SERVER_ACTIONS_BODY_SIZE_LIMIT_BYTES = 20 * 1024 * 1024;

/** Approximate FormData payload size (UTF-8 strings + File blobs). */
export function estimateFormDataPayloadBytes(formData: FormData): number {
  let total = 0;
  for (const [key, value] of formData.entries()) {
    // Multipart field overhead is small vs base64 page images; pad lightly.
    total += new TextEncoder().encode(key).length + 64;
    if (typeof value === "string") {
      total += new TextEncoder().encode(value).length;
    } else {
      total += value.size;
    }
  }
  return total;
}

export function serverActionBodyTooLargeMessage(
  limitBytes: number = SERVER_ACTIONS_BODY_SIZE_LIMIT_BYTES,
): string {
  const mb = Math.round(limitBytes / (1024 * 1024));
  return `上传内容过大（超过约 ${mb}MB 限制）。请减少 PDF 页数、改用较清晰／压缩的图片，或先贴上文字再比对。`;
}

export function isServerActionBodyTooLargeError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? "");
  return /body exceeded|body size limit|payload too large|request entity too large|\b413\b/i.test(
    msg,
  );
}
