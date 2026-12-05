import type { OcrInput, OcrProvider, OcrResult } from "./types";

function stubEmptyNote(purpose: OcrInput["purpose"]): string {
  if (purpose === "intake") {
    return "OCR 未配置：请手动粘贴或编辑盘口／询价文字后解析";
  }
  if (purpose === "spec") {
    return "OCR 未配置：请手动贴上或编辑规格／BOM 文字后确认";
  }
  return "OCR 未配置：请手动贴上或编辑合约文字后确认";
}

/** Always-available OCR: returns hint/paste text or empty; never throws. */
export class StubOcrProvider implements OcrProvider {
  async extract(input: OcrInput): Promise<OcrResult> {
    const pasted = input.hintText?.trim() || "";
    if (pasted) {
      return {
        text: pasted,
        provider: "paste",
        degraded: true,
        note: "已使用贴上文字（OCR 未启用）",
      };
    }
    return {
      text: "",
      provider: "stub",
      degraded: true,
      note: stubEmptyNote(input.purpose),
    };
  }
}
