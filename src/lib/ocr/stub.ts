import type { OcrInput, OcrProvider, OcrResult } from "./types";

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
      note: "OCR 未配置：请手动贴上或编辑合约文字后确认",
    };
  }
}
