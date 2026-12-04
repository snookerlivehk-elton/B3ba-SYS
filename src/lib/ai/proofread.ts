import { resolveChatModel } from "./models";

export type ProofreadUncertainSpan = {
  text: string;
  reason?: string;
};

export type ProofreadResult = {
  text: string;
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
 * AI proofread of OCR/pasted contract text via OpenRouter.
 * Flags uncertain spans; never throws — degrades to passthrough.
 */
export async function proofreadContractText(args: {
  rawText: string;
  roleLabel?: string;
}): Promise<ProofreadResult> {
  const raw = args.rawText ?? "";
  if (!raw.trim()) {
    return {
      text: "",
      uncertainSpans: [],
      notes: ["无文字可校对"],
      model: null,
      skipped: true,
      skipReason: "empty",
    };
  }

  if (!openRouterReady() || process.env.AI_OCR_ASSIST_ENABLED === "false") {
    return {
      text: raw,
      uncertainSpans: [],
      notes: ["OpenRouter 未配置或 OCR 辅助关闭：已保留原文，请人工校对后确认"],
      model: null,
      skipped: true,
      skipReason: "no_openrouter",
    };
  }

  const model = resolveChatModel(
    process.env.AI_MODEL_OCR_ASSIST,
    process.env.AI_MODEL_CONTRACT,
    process.env.AI_MODEL_DEFAULT,
  );
  const base =
    process.env.OPENROUTER_BASE_URL?.trim() || "https://openrouter.ai/api/v1";
  const timeoutMs = Number(process.env.AI_REQUEST_TIMEOUT_MS || 60000);

  const system = [
    "You proofread Chinese/English trade contract OCR text.",
    "Fix obvious OCR errors; keep meaning; do not invent clauses.",
    "Respond with JSON only:",
    '{"text":"...","uncertainSpans":[{"text":"...","reason":"..."}],"notes":["..."]}',
    "Mark any unclear amounts, dates, party names, or garbled tokens in uncertainSpans.",
  ].join(" ");

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const res = await fetch(`${base.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
        "Content-Type": "application/json",
        "HTTP-Referer": process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
        "X-Title": "VH systems contract proofread",
      },
      body: JSON.stringify({
        model,
        temperature: 0,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: system },
          {
            role: "user",
            content: `Role: ${args.roleLabel || "contract"}\n\nOCR text:\n${raw}`,
          },
        ],
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!res.ok) {
      return {
        text: raw,
        uncertainSpans: [],
        notes: [`AI 校对 HTTP ${res.status}；已保留 OCR 原文`],
        model,
        skipped: true,
        skipReason: `http_${res.status}`,
      };
    }

    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = json.choices?.[0]?.message?.content?.trim() || "";
    const parsed = parseProofreadJson(content, raw);
    return { ...parsed, model, skipped: false };
  } catch (err) {
    return {
      text: raw,
      uncertainSpans: [],
      notes: [
        `AI 校对失败：${err instanceof Error ? err.message : "unknown"}；已保留原文`,
      ],
      model,
      skipped: true,
      skipReason: "error",
    };
  }
}

function parseProofreadJson(content: string, fallback: string): Omit<
  ProofreadResult,
  "model" | "skipped" | "skipReason"
> {
  try {
    const start = content.indexOf("{");
    const end = content.lastIndexOf("}");
    const slice =
      start >= 0 && end > start ? content.slice(start, end + 1) : content;
    const data = JSON.parse(slice) as {
      text?: string;
      uncertainSpans?: ProofreadUncertainSpan[];
      notes?: string[];
    };
    return {
      text: typeof data.text === "string" && data.text.trim() ? data.text : fallback,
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
      uncertainSpans: [],
      notes: ["AI 返回无法解析，已保留原文"],
    };
  }
}
