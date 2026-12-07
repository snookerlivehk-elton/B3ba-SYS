import {
  getConfiguredVisionModel,
} from "@/lib/ai/modelConfig";
import { looksLikeTextOnlyVisionModel } from "@/lib/ai/models";
import { StubOcrProvider } from "./stub";
import {
  collectOcrImageParts,
  ocrPromptForPurpose,
  type OcrInput,
  type OcrProvider,
  type OcrResult,
} from "./types";

function openRouterReady(): boolean {
  return Boolean(process.env.OPENROUTER_API_KEY?.trim());
}

function emptyVisionResult(note: string): OcrResult {
  return {
    text: "",
    provider: "openrouter-vision",
    degraded: true,
    note,
  };
}

async function readErrorSnippet(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as {
      error?: { message?: string };
      message?: string;
    };
    const msg =
      body?.error?.message?.trim() || body?.message?.trim() || "";
    return msg.slice(0, 240);
  } catch {
    return "";
  }
}

/**
 * Uses OpenRouter vision/text as a pluggable OCR stand-in when Alibaba OCR
 * credentials are absent. When images were provided, failures keep a clear
 * note instead of silently looking like an empty paste stub.
 */
export class OpenRouterVisionOcrProvider implements OcrProvider {
  private fallback = new StubOcrProvider();

  async extract(input: OcrInput): Promise<OcrResult> {
    if (!openRouterReady()) {
      return this.fallback.extract(input);
    }

    const model = await getConfiguredVisionModel();
    const base =
      process.env.OPENROUTER_BASE_URL?.trim() || "https://openrouter.ai/api/v1";
    const timeoutMs = Number(process.env.AI_REQUEST_TIMEOUT_MS || 60000);
    const imageParts = collectOcrImageParts(input);
    const hasHint = Boolean(input.hintText?.trim());

    if (imageParts.length === 0) {
      // No rasterized images — paste path or unsupported MIME (e.g. raw PDF).
      if (hasHint) {
        return this.fallback.extract(input);
      }
      const mime = (input.mimeType || "").toLowerCase();
      if (mime.includes("pdf") || /\.pdf$/i.test(input.fileName || "")) {
        return emptyVisionResult(
          "PDF 未转成页图：请确认浏览器已渲染 PDF 页，或改上传图片／贴上文字",
        );
      }
      if (mime.startsWith("text/") || /\.(txt|md|csv)$/i.test(input.fileName || "")) {
        return emptyVisionResult(
          "文字档案未读出内容：请贴上合约文字后重试",
        );
      }
      if (mime && !mime.startsWith("image/")) {
        return emptyVisionResult(
          `附件类型 ${mime} 无法直接送 Vision：请上传图片／PDF（页图）或贴上文字`,
        );
      }
      return this.fallback.extract(input);
    }

    if (looksLikeTextOnlyVisionModel(model)) {
      return emptyVisionResult(
        `Vision 槽模型「${model}」疑似仅支持文字、无法读图。请在设定 → AI 模型改为接受图片的 slug（例：deepseek/deepseek-v4.1-flash 或 deepseek/deepseek-v4-flash-vision-exp）`,
      );
    }

    try {
      const content: Array<Record<string, unknown>> = [
        {
          type: "text",
          text: ocrPromptForPurpose(input.purpose),
        },
      ];

      for (let i = 0; i < imageParts.length; i++) {
        const part = imageParts[i]!;
        const mime = part.mimeType.startsWith("image/")
          ? part.mimeType
          : "image/png";
        const b64 = Buffer.from(part.bytes).toString("base64");
        if (imageParts.length > 1) {
          content.push({
            type: "text",
            text: `--- Image / page ${i + 1} of ${imageParts.length} ---`,
          });
        }
        content.push({
          type: "image_url",
          image_url: { url: `data:${mime};base64,${b64}` },
        });
      }

      if (hasHint) {
        content.push({
          type: "text",
          text: `User-provided hint / partial paste:\n${input.hintText!.trim()}`,
        });
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const res = await fetch(`${base.replace(/\/$/, "")}/chat/completions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
          "Content-Type": "application/json",
          "HTTP-Referer":
            process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
          "X-Title": "VH systems OCR",
        },
        body: JSON.stringify({
          model,
          messages: [{ role: "user", content }],
          temperature: 0,
        }),
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (!res.ok) {
        const detail = await readErrorSnippet(res);
        const modalityHint =
          res.status === 400 || res.status === 404
            ? "；若提示不支持 image，请更换 Vision 模型为可接受图片的 slug"
            : "";
        return emptyVisionResult(
          `OpenRouter OCR HTTP ${res.status}${detail ? `：${detail}` : ""}${modalityHint}（模型 ${model}）`,
        );
      }

      const json = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const text = json.choices?.[0]?.message?.content?.trim() || "";
      if (!text) {
        return emptyVisionResult(
          `Vision 模型「${model}」未返回文字：请确认模型可读图，或换更清晰图片／PDF 页后重试`,
        );
      }
      return {
        text,
        provider: "openrouter-vision",
        degraded: false,
        note: `OCR via OpenRouter (${model})`,
      };
    } catch (err) {
      return emptyVisionResult(
        `OCR 失败：${err instanceof Error ? err.message : "unknown"}（模型 ${model}）`,
      );
    }
  }
}
