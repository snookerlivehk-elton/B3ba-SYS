import type { SpecBomRow } from "@/lib/trading/specBom";
import { parseSpecBomRows } from "@/lib/trading/specBom";
import { resolveChatModel } from "./models";
import type { ProofreadUncertainSpan } from "./proofread";

export type SpecExtractResult = {
  text: string;
  rows: SpecBomRow[];
  uncertainSpans: ProofreadUncertainSpan[];
  notes: string[];
  model: string | null;
  skipped: boolean;
  skipReason?: string;
};

function openRouterReady(): boolean {
  return Boolean(process.env.OPENROUTER_API_KEY?.trim());
}

/**
 * AI proofread + BOM structure extract via OpenRouter.
 * Never throws — degrades to passthrough text with empty rows.
 * Does NOT fill supply/customer template fields.
 */
export async function extractSpecBom(args: {
  rawText: string;
}): Promise<SpecExtractResult> {
  const raw = args.rawText ?? "";
  if (!raw.trim()) {
    return {
      text: "",
      rows: [],
      uncertainSpans: [],
      notes: ["无文字可提取"],
      model: null,
      skipped: true,
      skipReason: "empty",
    };
  }

  if (!openRouterReady() || process.env.AI_OCR_ASSIST_ENABLED === "false") {
    return {
      text: raw,
      rows: [],
      uncertainSpans: [],
      notes: [
        "OpenRouter 未配置或 OCR 辅助关闭：已保留原文，请人工整理表格后确认",
      ],
      model: null,
      skipped: true,
      skipReason: "no_openrouter",
    };
  }

  const model = resolveChatModel(
    process.env.AI_MODEL_OCR_ASSIST,
    process.env.AI_MODEL_SUPPLY_INTAKE,
    process.env.AI_MODEL_DEFAULT,
  );
  const base =
    process.env.OPENROUTER_BASE_URL?.trim() || "https://openrouter.ai/api/v1";
  const timeoutMs = Number(process.env.AI_REQUEST_TIMEOUT_MS || 60000);

  const system = [
    "You extract SPEC/BOM tables from Chinese/English hardware OCR text.",
    "Fix obvious OCR errors; keep meaning; do not invent parts.",
    "Map table columns to rows: module (category/manufacture/module name), description (option/spec), qty.",
    "Respond with JSON only:",
    '{"text":"full cleaned text","rows":[{"module":"...","description":"...","qty":"..."}],"uncertainSpans":[{"text":"...","reason":"..."}],"notes":["..."]}',
    "qty may be a number or string; use empty string when unknown.",
    "Do not invent missing quantities or modules.",
  ].join(" ");

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const res = await fetch(`${base.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
        "Content-Type": "application/json",
        "HTTP-Referer":
          process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
        "X-Title": "VH systems SPEC/BOM extract",
      },
      body: JSON.stringify({
        model,
        temperature: 0,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: system },
          {
            role: "user",
            content: `OCR / pasted SPEC text:\n${raw}`,
          },
        ],
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!res.ok) {
      return {
        text: raw,
        rows: [],
        uncertainSpans: [],
        notes: [`AI 提取 HTTP ${res.status}；已保留 OCR 原文`],
        model,
        skipped: true,
        skipReason: `http_${res.status}`,
      };
    }

    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = json.choices?.[0]?.message?.content?.trim() || "";
    const parsed = parseSpecExtractJson(content, raw);
    return { ...parsed, model, skipped: false };
  } catch (err) {
    return {
      text: raw,
      rows: [],
      uncertainSpans: [],
      notes: [
        `AI 提取失败：${err instanceof Error ? err.message : "unknown"}；已保留原文`,
      ],
      model,
      skipped: true,
      skipReason: "error",
    };
  }
}

function parseSpecExtractJson(
  content: string,
  fallback: string,
): Omit<SpecExtractResult, "model" | "skipped" | "skipReason"> {
  try {
    const start = content.indexOf("{");
    const end = content.lastIndexOf("}");
    const slice =
      start >= 0 && end > start ? content.slice(start, end + 1) : content;
    const data = JSON.parse(slice) as {
      text?: string;
      rows?: unknown;
      uncertainSpans?: ProofreadUncertainSpan[];
      notes?: string[];
    };
    return {
      text:
        typeof data.text === "string" && data.text.trim()
          ? data.text
          : fallback,
      rows: parseSpecBomRows(data.rows),
      uncertainSpans: Array.isArray(data.uncertainSpans)
        ? data.uncertainSpans.filter((s) => s && typeof s.text === "string")
        : [],
      notes: Array.isArray(data.notes)
        ? data.notes.filter((n): n is string => typeof n === "string")
        : [],
    };
  } catch {
    return {
      text: fallback,
      rows: [],
      uncertainSpans: [],
      notes: ["AI 返回无法解析，已保留原文"],
    };
  }
}
