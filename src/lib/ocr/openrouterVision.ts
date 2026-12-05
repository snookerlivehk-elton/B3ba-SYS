import { getConfiguredVisionModel } from "@/lib/ai/modelConfig";
import {
  collectOcrImageParts,
  ocrPromptForPurpose,
  type OcrInput,
  type OcrProvider,
  type OcrResult,
} from "./types";
import { StubOcrProvider } from "./stub";

function openRouterReady(): boolean {
  return Boolean(process.env.OPENROUTER_API_KEY?.trim());
}

/**
 * Uses OpenRouter vision/text as a pluggable OCR stand-in when Alibaba OCR
 * credentials are absent. Falls back to stub on any failure.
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

      if (input.hintText?.trim()) {
        content.push({
          type: "text",
          text: `User-provided hint / partial paste:\n${input.hintText.trim()}`,
        });
      }

      if (imageParts.length === 0 && !input.hintText?.trim()) {
        return this.fallback.extract(input);
      }

      // Vision models need at least one image; hint-only → stub paste path.
      if (imageParts.length === 0) {
        return this.fallback.extract(input);
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const res = await fetch(`${base.replace(/\/$/, "")}/chat/completions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
          "Content-Type": "application/json",
          "HTTP-Referer": process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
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
        const stub = await this.fallback.extract(input);
        return {
          ...stub,
          note: `OpenRouter OCR HTTP ${res.status}；已降级。${stub.note || ""}`.trim(),
        };
      }

      const json = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const text = json.choices?.[0]?.message?.content?.trim() || "";
      if (!text) {
        return this.fallback.extract(input);
      }
      return {
        text,
        provider: "openrouter-vision",
        degraded: false,
        note: `OCR via OpenRouter (${model})`,
      };
    } catch (err) {
      const stub = await this.fallback.extract(input);
      return {
        ...stub,
        note: `OCR 失败已降级：${err instanceof Error ? err.message : "unknown"}`,
      };
    }
  }
}
