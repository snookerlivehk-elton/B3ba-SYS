import { resolveVisionModel } from "@/lib/ai/models";
import type { OcrInput, OcrProvider, OcrResult } from "./types";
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

    const model = resolveVisionModel(
      process.env.AI_MODEL_VISION,
      process.env.AI_MODEL_OCR_ASSIST,
      process.env.AI_MODEL_DEFAULT,
    );
    const base =
      process.env.OPENROUTER_BASE_URL?.trim() || "https://openrouter.ai/api/v1";
    const timeoutMs = Number(process.env.AI_REQUEST_TIMEOUT_MS || 60000);

    try {
      const content: Array<Record<string, unknown>> = [
        {
          type: "text",
          text:
            "Extract all readable contract text from this document image. " +
            "Return plain text only, preserving line breaks. If unreadable, say so briefly.",
        },
      ];

      if (input.bytes && input.bytes.byteLength > 0) {
        const mime = input.mimeType || "image/png";
        if (mime.startsWith("image/")) {
          const b64 = Buffer.from(input.bytes).toString("base64");
          content.push({
            type: "image_url",
            image_url: { url: `data:${mime};base64,${b64}` },
          });
        }
      }

      if (input.hintText?.trim()) {
        content.push({
          type: "text",
          text: `User-provided hint / partial paste:\n${input.hintText.trim()}`,
        });
      }

      if (content.length === 1 && !input.hintText?.trim()) {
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
