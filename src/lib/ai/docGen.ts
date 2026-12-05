import { getConfiguredTextModel } from "./modelConfig";
import {
  formatDocSkillFewShots,
  type DocSkillSnippet,
} from "@/lib/trading/docSkillExamples";

export type DocGenResult = {
  text: string;
  model: string | null;
  skipped: boolean;
  skipReason?: string;
  notes: string[];
};

function openRouterReady(): boolean {
  return Boolean(process.env.OPENROUTER_API_KEY?.trim());
}

function featureEnabled(): boolean {
  return process.env.AI_DOC_GEN_ENABLED !== "false";
}

/**
 * Generate a first draft from template system prompt + user brief (+ optional OCR).
 * Uses the existing OpenRouter **text** model slot. Soft-degrades without key.
 */
export async function generateDocumentDraft(args: {
  systemPrompt: string;
  templateName: string;
  briefText: string;
  ocrText?: string | null;
  outlineHint?: string | null;
  /** Linked supply／customer field snapshot (P2). */
  linkedSnapshot?: string | null;
  /** Top N finalized skill-library snippets for this template (P3). */
  fewShotExamples?: DocSkillSnippet[] | null;
}): Promise<DocGenResult> {
  const brief = (args.briefText ?? "").trim();
  const ocr = (args.ocrText ?? "").trim();
  const linked = (args.linkedSnapshot ?? "").trim();
  const fewShotBlock = formatDocSkillFewShots(args.fewShotExamples ?? []);
  if (!brief && !ocr && !linked) {
    return {
      text: "",
      model: null,
      skipped: true,
      skipReason: "empty",
      notes: ["请填写说明、选择货源／客源，或上传可识别的图片／PDF"],
    };
  }

  if (!openRouterReady() || !featureEnabled()) {
    const fallback = buildOfflineDraft({
      templateName: args.templateName,
      briefText: brief,
      ocrText: ocr,
      outlineHint: args.outlineHint,
      linkedSnapshot: linked,
      fewShotBlock,
    });
    return {
      text: fallback,
      model: null,
      skipped: true,
      skipReason: "no_openrouter",
      notes: [
        fewShotBlock
          ? `OpenRouter 未配置或文件生成关闭：已用说明／关联字段／OCR／${(args.fewShotExamples ?? []).length} 条定稿样例生成离线骨架，请人工改稿`
          : "OpenRouter 未配置或文件生成关闭：已用说明／关联字段／OCR 生成离线骨架，请人工改稿",
      ],
    };
  }

  const model = await getConfiguredTextModel();
  const base =
    process.env.OPENROUTER_BASE_URL?.trim() || "https://openrouter.ai/api/v1";
  const timeoutMs = Number(process.env.AI_REQUEST_TIMEOUT_MS || 60000);

  const system = [
    "You are a bilingual (Chinese preferred, English when asked) business document writer for GPU / AI server trading (VH systems).",
    "Follow the template instructions exactly. Do not invent fake prices, party names, or legal clauses not implied by the brief or linked records.",
    "When Linked record fields are provided, use those facts (parties, package, locations, prices, payment, remarks) as authoritative; do not contradict them.",
    "When finalized style examples are provided, match their tone and structure; do not copy their parties, prices, or other facts.",
    "Respond with JSON only: {\"text\":\"...\",\"notes\":[\"...\"]}",
    "Put the full document body in text (plain text, use blank lines between sections).",
    `Template: ${args.templateName}`,
    args.systemPrompt.trim(),
  ].join("\n");

  const userParts = [
    `Brief / requirements:\n${brief || "（无）"}`,
  ];
  if (linked) {
    userParts.push(`Linked record fields (authoritative):\n${linked}`);
  }
  if (ocr) {
    userParts.push(`OCR / uploaded source text:\n${ocr}`);
  }
  if (fewShotBlock) {
    userParts.push(fewShotBlock);
  }
  if (args.outlineHint?.trim()) {
    userParts.push(`Suggested outline:\n${args.outlineHint.trim()}`);
  }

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
        "X-Title": "VH systems document generate",
      },
      body: JSON.stringify({
        model,
        temperature: 0.3,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: system },
          { role: "user", content: userParts.join("\n\n") },
        ],
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!res.ok) {
      const fallback = buildOfflineDraft({
        templateName: args.templateName,
        briefText: brief,
        ocrText: ocr,
        outlineHint: args.outlineHint,
        linkedSnapshot: linked,
        fewShotBlock,
      });
      return {
        text: fallback,
        model,
        skipped: true,
        skipReason: `http_${res.status}`,
        notes: [`AI 生成 HTTP ${res.status}；已回退离线骨架`],
      };
    }

    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = json.choices?.[0]?.message?.content?.trim() || "";
    const parsed = parseDocGenJson(content);
    if (!parsed.text.trim()) {
      return {
        text: buildOfflineDraft({
          templateName: args.templateName,
          briefText: brief,
          ocrText: ocr,
          outlineHint: args.outlineHint,
          linkedSnapshot: linked,
          fewShotBlock,
        }),
        model,
        skipped: true,
        skipReason: "empty_response",
        notes: ["AI 返回空文；已回退离线骨架", ...parsed.notes],
      };
    }
    const notes = [...parsed.notes];
    if (fewShotBlock) {
      notes.push(
        `已注入 ${(args.fewShotExamples ?? []).length} 条同范本定稿样例（few-shot）`,
      );
    }
    return { text: parsed.text, model, skipped: false, notes };
  } catch (err) {
    return {
      text: buildOfflineDraft({
        templateName: args.templateName,
        briefText: brief,
        ocrText: ocr,
        outlineHint: args.outlineHint,
        linkedSnapshot: linked,
        fewShotBlock,
      }),
      model,
      skipped: true,
      skipReason: "error",
      notes: [
        `AI 生成失败：${err instanceof Error ? err.message : "unknown"}；已回退离线骨架`,
      ],
    };
  }
}

/**
 * Revise an existing draft with a user instruction via the text model slot.
 */
export async function reviseDocumentDraft(args: {
  systemPrompt: string;
  templateName: string;
  currentText: string;
  instruction: string;
}): Promise<DocGenResult> {
  const current = (args.currentText ?? "").trim();
  const instruction = (args.instruction ?? "").trim();
  if (!current) {
    return {
      text: "",
      model: null,
      skipped: true,
      skipReason: "empty",
      notes: ["无现有草稿可改"],
    };
  }
  if (!instruction) {
    return {
      text: current,
      model: null,
      skipped: true,
      skipReason: "empty_instruction",
      notes: ["请填写改稿说明"],
    };
  }

  if (!openRouterReady() || !featureEnabled()) {
    return {
      text: `${current}\n\n——\n【待改】${instruction}`,
      model: null,
      skipped: true,
      skipReason: "no_openrouter",
      notes: ["OpenRouter 未配置：已把改稿说明附在文末，请人工处理"],
    };
  }

  const model = await getConfiguredTextModel();
  const base =
    process.env.OPENROUTER_BASE_URL?.trim() || "https://openrouter.ai/api/v1";
  const timeoutMs = Number(process.env.AI_REQUEST_TIMEOUT_MS || 60000);

  const system = [
    "You revise business documents for GPU / AI server trading (VH systems).",
    "Apply the user's revision instruction. Keep factual content unless asked to change it.",
    "Do not invent prices or party names. Respond with JSON only: {\"text\":\"...\",\"notes\":[\"...\"]}",
    `Template: ${args.templateName}`,
    args.systemPrompt.trim(),
  ].join("\n");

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
        "X-Title": "VH systems document revise",
      },
      body: JSON.stringify({
        model,
        temperature: 0.3,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: system },
          {
            role: "user",
            content: `Current draft:\n${current}\n\nRevision instruction:\n${instruction}`,
          },
        ],
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!res.ok) {
      return {
        text: `${current}\n\n——\n【待改】${instruction}`,
        model,
        skipped: true,
        skipReason: `http_${res.status}`,
        notes: [`AI 改稿 HTTP ${res.status}；已附说明于文末`],
      };
    }

    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = json.choices?.[0]?.message?.content?.trim() || "";
    const parsed = parseDocGenJson(content);
    if (!parsed.text.trim()) {
      return {
        text: current,
        model,
        skipped: true,
        skipReason: "empty_response",
        notes: ["AI 返回空文；保留原稿", ...parsed.notes],
      };
    }
    return { text: parsed.text, model, skipped: false, notes: parsed.notes };
  } catch (err) {
    return {
      text: `${current}\n\n——\n【待改】${instruction}`,
      model,
      skipped: true,
      skipReason: "error",
      notes: [
        `AI 改稿失败：${err instanceof Error ? err.message : "unknown"}；已附说明于文末`,
      ],
    };
  }
}

const SECTION_MARKERS = ["一", "二", "三", "四", "五", "六"] as const;

export function buildOfflineDraft(args: {
  templateName: string;
  briefText: string;
  ocrText?: string;
  outlineHint?: string | null;
  linkedSnapshot?: string | null;
  /** Pre-formatted few-shot block (optional). */
  fewShotBlock?: string | null;
}): string {
  const lines = [`【${args.templateName}】（离线骨架）`];
  let n = 0;
  const pushSection = (title: string, body: string) => {
    const marker = SECTION_MARKERS[n] ?? String(n + 1);
    n += 1;
    lines.push("", `${marker}、${title}`, body);
  };

  pushSection("需求说明", args.briefText.trim() || "（待补充）");
  if (args.linkedSnapshot?.trim()) {
    pushSection("关联货源／客源字段", args.linkedSnapshot.trim());
  }
  if (args.ocrText?.trim()) {
    pushSection("来源文字（OCR／上传）", args.ocrText.trim());
  }
  if (args.fewShotBlock?.trim()) {
    pushSection("定稿样例（few-shot）", args.fewShotBlock.trim());
  }
  if (args.outlineHint?.trim()) {
    pushSection("建议结构", args.outlineHint.trim());
  }
  lines.push("", "——", "请据以上内容人工完善正文。");
  return lines.join("\n");
}

function parseDocGenJson(content: string): { text: string; notes: string[] } {
  try {
    const start = content.indexOf("{");
    const end = content.lastIndexOf("}");
    const slice =
      start >= 0 && end > start ? content.slice(start, end + 1) : content;
    const data = JSON.parse(slice) as { text?: string; notes?: string[] };
    return {
      text: typeof data.text === "string" ? data.text : "",
      notes: Array.isArray(data.notes)
        ? data.notes.filter((n): n is string => typeof n === "string")
        : [],
    };
  } catch {
    // If model returned plain text, accept it.
    const trimmed = content.trim();
    if (trimmed && !trimmed.startsWith("{")) {
      return { text: trimmed, notes: [] };
    }
    return { text: "", notes: ["AI 返回无法解析"] };
  }
}
