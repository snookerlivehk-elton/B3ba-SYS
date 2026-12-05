import { describe, expect, it } from "vitest";
import {
  decodeIntakeOcrImages,
  isIntakeOcrFileMime,
  isIntakeOcrImageMime,
  isIntakeOcrPdfMime,
  joinOcrPageTexts,
  mergeOcrIntoPaste,
  normalizeIntakeImageMime,
  stripDataUrlBase64,
  MAX_INTAKE_OCR_IMAGES,
} from "./intakeMedia";
import { collectOcrImageParts, ocrPromptForPurpose } from "./types";

describe("intake OCR media helpers", () => {
  it("accepts image and PDF mime allowlist", () => {
    expect(isIntakeOcrImageMime("image/png")).toBe(true);
    expect(isIntakeOcrImageMime("image/jpeg")).toBe(true);
    expect(isIntakeOcrPdfMime("application/pdf")).toBe(true);
    expect(isIntakeOcrFileMime("application/pdf")).toBe(true);
    expect(isIntakeOcrFileMime("application/zip")).toBe(false);
  });

  it("normalizes jpg → jpeg and strips data URL", () => {
    expect(normalizeIntakeImageMime("image/jpg")).toBe("image/jpeg");
    expect(stripDataUrlBase64("data:image/png;base64,abc123")).toBe("abc123");
    expect(stripDataUrlBase64("abc123")).toBe("abc123");
  });

  it("decodes valid base64 image parts", () => {
    const b64 = Buffer.from("hello-ocr").toString("base64");
    const r = decodeIntakeOcrImages([
      { mimeType: "image/png", base64: b64 },
      { mimeType: "image/jpeg", base64: `data:image/jpeg;base64,${b64}` },
    ]);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.images).toHaveLength(2);
    expect(r.images[0]!.bytes.toString()).toBe("hello-ocr");
    expect(r.notes.join(" ")).toMatch(/2/);
  });

  it("rejects empty and over-limit payloads", () => {
    expect(decodeIntakeOcrImages([]).ok).toBe(false);
    const tooMany = Array.from({ length: MAX_INTAKE_OCR_IMAGES + 1 }, () => ({
      mimeType: "image/png",
      base64: Buffer.from("x").toString("base64"),
    }));
    const r = decodeIntakeOcrImages(tooMany);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.error).toMatch(/最多/);
  });

  it("rejects non-image mime on server decode path", () => {
    const r = decodeIntakeOcrImages([
      {
        mimeType: "application/pdf",
        base64: Buffer.from("%PDF").toString("base64"),
      },
    ]);
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.error).toMatch(/页图/);
  });

  it("joins and merges paste text", () => {
    expect(joinOcrPageTexts(["a", "", "b"])).toBe("a\n\nb");
    expect(mergeOcrIntoPaste("", "OCR")).toBe("OCR");
    expect(mergeOcrIntoPaste("typed", "OCR")).toBe("typed\n\nOCR");
    expect(mergeOcrIntoPaste("typed", "")).toBe("typed");
  });

  it("collectOcrImageParts merges single + multi", () => {
    const parts = collectOcrImageParts({
      bytes: Buffer.from("a"),
      mimeType: "image/png",
      images: [
        { bytes: Buffer.from("b"), mimeType: "image/jpeg" },
        { bytes: Buffer.from("c"), mimeType: "application/pdf" },
      ],
    });
    expect(parts).toHaveLength(2);
    expect(parts[0]!.mimeType).toBe("image/png");
    expect(parts[1]!.mimeType).toBe("image/jpeg");
  });

  it("ocrPromptForPurpose covers intake／contract／spec／document", () => {
    expect(ocrPromptForPurpose("intake")).toMatch(/inquiry|offer|trading/i);
    expect(ocrPromptForPurpose("contract")).toMatch(/contract/i);
    expect(ocrPromptForPurpose("spec")).toMatch(/SPEC|BOM/i);
    expect(ocrPromptForPurpose("document")).toMatch(/business document/i);
    // Missing purpose must not silently pick SPEC — default is contract.
    expect(ocrPromptForPurpose(undefined)).toMatch(/contract/i);
    expect(ocrPromptForPurpose(undefined)).not.toMatch(/SPEC|BOM/i);
  });
});
