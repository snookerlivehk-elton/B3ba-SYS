"use server";

import { requireTradingContext } from "@/lib/auth/require";
import {
  fillIntakeFromText,
  type IntakeFillResult,
  type IntakeKind,
} from "@/lib/ai/intakeFill";
import { getOcrProvider } from "@/lib/ocr";
import {
  decodeIntakeOcrImages,
  type IntakeOcrImageInput,
} from "@/lib/ocr/intakeMedia";
import { loadFieldLexicon } from "@/lib/trading/loadFieldLexicon";

export async function parseIntakeTextAction(args: {
  kind: IntakeKind;
  text: string;
}): Promise<IntakeFillResult> {
  await requireTradingContext();
  const lexicon = await loadFieldLexicon();
  return fillIntakeFromText({
    kind: args.kind,
    rawText: args.text,
    lexicon,
  });
}

export type IntakeOcrMediaResult = {
  text: string;
  notes: string[];
  degraded: boolean;
  /** Soft/hard message — never blocks create-form save. */
  error: string | null;
};

function openRouterReady(): boolean {
  return Boolean(process.env.OPENROUTER_API_KEY?.trim());
}

/**
 * Ephemeral Vision OCR for create-form AI assist.
 * Accepts page/images only (client converts PDF → PNGs). Does NOT store attachments.
 */
export async function ocrIntakeMediaAction(args: {
  images: IntakeOcrImageInput[];
}): Promise<IntakeOcrMediaResult> {
  await requireTradingContext();

  const decoded = decodeIntakeOcrImages(args.images || []);
  if (!decoded.ok) {
    return {
      text: "",
      notes: decoded.notes,
      degraded: true,
      error: decoded.error,
    };
  }

  if (!openRouterReady() || process.env.AI_OCR_ASSIST_ENABLED === "false") {
    return {
      text: "",
      notes: [
        ...decoded.notes,
        "无 OpenRouter／OCR 时可用粘贴＋词表解析；不挡保存",
      ],
      degraded: true,
      error:
        "未配置 OpenRouter：无法图片 OCR，请手动粘贴文字后点「解析并填入」（词表仍可用）",
    };
  }

  const ocr = await getOcrProvider().extract({
    purpose: "intake",
    images: decoded.images,
  });

  const notes = [
    ...decoded.notes,
    ...(ocr.note ? [ocr.note] : []),
  ];

  if (!ocr.text.trim()) {
    return {
      text: "",
      notes,
      degraded: true,
      error:
        ocr.note ||
        "未能识别文字：请换更清晰的图片／PDF，或手动粘贴后解析",
    };
  }

  return {
    text: ocr.text,
    notes,
    degraded: ocr.degraded,
    error: ocr.degraded
      ? ocr.note || "OCR 已降级：请核对粘贴框文字后再解析"
      : null,
  };
}
