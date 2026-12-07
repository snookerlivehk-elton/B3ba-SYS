import { getConfiguredTextModel } from "./modelConfig";
import {
  explainDiffFromTexts,
  formatChangedHunksForPrompt,
  type DiffExplanation,
} from "@/lib/trading/contractDiffExplain";
import { diffLines } from "@/lib/trading/textDiff";

function openRouterReady(): boolean {
  return Boolean(process.env.OPENROUTER_API_KEY?.trim());
}

/**
 * Prefer OpenRouter text slot for a Chinese clause-level summary of
 * ORIGINAL vs SIGNED. Soft-degrades to heuristic bullets without a key.
 */
export async function summarizeContractDiff(args: {
  original: string;
  signed: string;
}): Promise<DiffExplanation> {
  const original = args.original ?? "";
  const signed = args.signed ?? "";
  const heuristic = explainDiffFromTexts(original, signed);

  if (!original.trim() && !signed.trim()) {
    return {
      bullets: ["无合约文字可比对"],
      source: "heuristic",
      note: "两侧皆空",
    };
  }

  if (!openRouterReady() || process.env.AI_OCR_ASSIST_ENABLED === "false") {
    return {
      ...heuristic,
      note: "OpenRouter 未配置：已用规则摘要差异",
    };
  }

  const chunks = diffLines(original, signed);
  const changed = formatChangedHunksForPrompt(chunks);
  if (!changed.trim()) {
    return heuristic;
  }

  const model = await getConfiguredTextModel();
  const base =
    process.env.OPENROUTER_BASE_URL?.trim() || "https://openrouter.ai/api/v1";
  const timeoutMs = Number(process.env.AI_REQUEST_TIMEOUT_MS || 60000);

  const system = [
    "你是贸易合约文字比对助手（VH systems）。",
    "根据 ORIGINAL（原生）与 SIGNED（签回）的行级差异，用简体中文列出条款级变更要点。",
    "只做可读摘要，不做法律意见、不判断效力、不臆造未出现的条款。",
    "每条一句、尽量具体（如标题、甲方地址、联系人→法人、序言缩短）。",
    "最多 10 条。Respond with JSON only: {\"bullets\":[\"...\"]}",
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
        "X-Title": "VH systems contract diff summary",
      },
      body: JSON.stringify({
        model,
        temperature: 0.1,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: system },
          {
            role: "user",
            content: [
              "以下为签回相对原文的差异行（+ 新增，− 删除）：",
              changed,
              "",
              "启发式参考（可改进，勿原样照抄若不够准）：",
              ...heuristic.bullets.map((b) => `- ${b}`),
            ].join("\n"),
          },
        ],
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!res.ok) {
      return {
        ...heuristic,
        model,
        note: `AI 摘要 HTTP ${res.status}；已用规则摘要`,
      };
    }

    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = json.choices?.[0]?.message?.content?.trim() || "";
    const bullets = parseBulletsJson(content);
    if (bullets.length === 0) {
      return {
        ...heuristic,
        model,
        note: "AI 摘要无法解析；已用规则摘要",
      };
    }

    return {
      bullets: bullets.slice(0, 10),
      source: "ai",
      model,
    };
  } catch (err) {
    return {
      ...heuristic,
      model,
      note: `AI 摘要失败：${err instanceof Error ? err.message : "unknown"}；已用规则摘要`,
    };
  }
}

function parseBulletsJson(content: string): string[] {
  try {
    const start = content.indexOf("{");
    const end = content.lastIndexOf("}");
    const slice =
      start >= 0 && end > start ? content.slice(start, end + 1) : content;
    const data = JSON.parse(slice) as { bullets?: unknown };
    if (!Array.isArray(data.bullets)) return [];
    return data.bullets
      .filter((b): b is string => typeof b === "string")
      .map((b) => b.trim())
      .filter(Boolean);
  } catch {
    return [];
  }
}
