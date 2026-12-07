import { getConfiguredTextModel } from "./modelConfig";
import {
  bodyPartsFromSpans,
  countOverview,
  ensureSpanNotes,
  explainDiffFromTexts,
  formatChangedHunksForPrompt,
  type AnnotatedSpan,
  type DiffCategory,
  type DiffExplanation,
  type DiffSeverity,
} from "@/lib/trading/contractDiffExplain";
import { diffLines } from "@/lib/trading/textDiff";

function openRouterReady(): boolean {
  return Boolean(process.env.OPENROUTER_API_KEY?.trim());
}

/**
 * Prefer OpenRouter text slot for severity-annotated ORIGINAL vs SIGNED review.
 * Soft-degrades to heuristic spans (each with a Chinese note) without a key.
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
      overview: {
        conflict: 0,
        aOnly: 0,
        bHint: 0,
        format: 0,
        substantive: 0,
      },
      spans: [],
      bodyParts: [],
    };
  }

  if (!openRouterReady() || process.env.AI_OCR_ASSIST_ENABLED === "false") {
    return {
      ...heuristic,
      note: "OpenRouter 未配置：已用规则标注差异",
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
    "ORIGINAL＝原文（A），SIGNED＝签回（B）。",
    "按差异严重度标注：conflict＝双方对同一事项表述冲突；a_only＝原文独有、签回无；b_hint＝签回另有写法或原文缺失。",
    "category：format＝空白／换行／序号位移等版式；substantive＝金额、数量、主体、权利义务等实质。",
    "每个 span 必须有简体中文 note，说明与另一版本如何不同（对照口吻，如「对照签回：…」）。",
    "不做法律意见、不臆造未出现的条款。最多 16 个 span。",
    'Respond with JSON only: {"spans":[{"severity":"conflict|a_only|b_hint","category":"format|substantive","aText":"...","bText":"...","note":"..."}],"bullets":["摘要要点…"]}',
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
        "X-Title": "VH systems contract severity annotate",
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
              "规则标注参考（可改进 note，但勿丢掉差异；每条须有对照说明）：",
              ...heuristic.spans.slice(0, 16).map(
                (s) =>
                  `- [${s.severity}/${s.category}] a=「${clip(s.aText, 40)}」 b=「${clip(s.bText || "", 40)}」 note=${s.note}`,
              ),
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
        note: `AI 标注 HTTP ${res.status}；已用规则标注`,
      };
    }

    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = json.choices?.[0]?.message?.content?.trim() || "";
    const parsed = parseAnnotationJson(content);
    if (!parsed || parsed.spans.length === 0) {
      return {
        ...heuristic,
        model,
        note: "AI 标注无法解析；已用规则标注",
      };
    }

    const spans = ensureSpanNotes(parsed.spans, heuristic.spans);
    const overview = countOverview(spans);
    const bodyParts = bodyPartsFromSpans(
      original,
      spans,
      heuristic.bodyParts,
    );
    const bullets =
      parsed.bullets.length > 0
        ? parsed.bullets.slice(0, 12)
        : heuristic.bullets;

    return {
      bullets,
      source: "ai",
      model,
      overview,
      spans,
      bodyParts,
    };
  } catch (err) {
    return {
      ...heuristic,
      model,
      note: `AI 标注失败：${err instanceof Error ? err.message : "unknown"}；已用规则标注`,
    };
  }
}

function parseAnnotationJson(content: string): {
  spans: AnnotatedSpan[];
  bullets: string[];
} | null {
  try {
    const start = content.indexOf("{");
    const end = content.lastIndexOf("}");
    const slice =
      start >= 0 && end > start ? content.slice(start, end + 1) : content;
    const data = JSON.parse(slice) as {
      spans?: unknown;
      bullets?: unknown;
    };
    const bullets = Array.isArray(data.bullets)
      ? data.bullets
          .filter((b): b is string => typeof b === "string")
          .map((b) => b.trim())
          .filter(Boolean)
      : [];
    if (!Array.isArray(data.spans)) {
      // Legacy #55 shape: bullets only
      if (bullets.length > 0) {
        return { spans: [], bullets };
      }
      return null;
    }
    const spans: AnnotatedSpan[] = [];
    for (const raw of data.spans) {
      if (!raw || typeof raw !== "object") continue;
      const s = raw as Record<string, unknown>;
      const severity = parseSeverity(s.severity);
      const category = parseCategory(s.category);
      const aText = typeof s.aText === "string" ? s.aText : "";
      const bText = typeof s.bText === "string" ? s.bText : undefined;
      const note = typeof s.note === "string" ? s.note.trim() : "";
      if (!severity) continue;
      if (!aText && !bText && !note) continue;
      spans.push({
        severity,
        category,
        aText,
        bText,
        note: note || "（待说明）",
      });
    }
    return { spans: spans.slice(0, 16), bullets };
  } catch {
    return null;
  }
}

function parseSeverity(v: unknown): DiffSeverity | null {
  if (typeof v !== "string") return null;
  const t = v.trim().toLowerCase().replace(/-/g, "_");
  if (t === "conflict" || t === "冲突") return "conflict";
  if (t === "a_only" || t === "aonly" || t === "原文独有") return "a_only";
  if (
    t === "b_hint" ||
    t === "bhint" ||
    t === "b_only" ||
    t === "签回另有" ||
    t === "签回对照"
  ) {
    return "b_hint";
  }
  return null;
}

function parseCategory(v: unknown): DiffCategory {
  if (typeof v !== "string") return "substantive";
  const t = v.trim().toLowerCase();
  if (t === "format" || t === "格式" || t === "版式") return "format";
  return "substantive";
}

function clip(s: string, max: number): string {
  const t = s.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  return `${t.slice(0, Math.max(0, max - 1))}…`;
}
