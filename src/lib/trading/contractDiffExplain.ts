import { diffLines, type DiffChunk } from "@/lib/trading/textDiff";

export type DiffExplanationSource = "ai" | "heuristic";

/** Severity colors: red conflict · yellow A-only · blue B-hint · black equal */
export type DiffSeverity = "conflict" | "a_only" | "b_hint";

/** Orthogonal to severity: layout/whitespace vs clause substance */
export type DiffCategory = "format" | "substantive";

export type AnnotatedSpan = {
  severity: DiffSeverity;
  category: DiffCategory;
  /** Highlighted A（原文）text; empty for pure B-only hints */
  aText: string;
  /** Chinese note explaining how this differs from the other version */
  note: string;
  /** Optional B（签回）snippet for conflict / b_hint */
  bText?: string;
};

/** Render parts for A-body annotated view (in document order) */
export type AnnotatedBodyPart =
  | { kind: "equal"; text: string }
  | {
      kind: DiffSeverity;
      text: string;
      note: string;
      category: DiffCategory;
      bText?: string;
    };

export type DiffAnnotationOverview = {
  conflict: number;
  aOnly: number;
  bHint: number;
  format: number;
  substantive: number;
};

export type DiffExplanation = {
  bullets: string[];
  source: DiffExplanationSource;
  model?: string | null;
  note?: string;
  overview: DiffAnnotationOverview;
  spans: AnnotatedSpan[];
  bodyParts: AnnotatedBodyPart[];
};

type ChangePair = {
  removed: string[];
  added: string[];
};

const EMPTY_OVERVIEW: DiffAnnotationOverview = {
  conflict: 0,
  aOnly: 0,
  bHint: 0,
  format: 0,
  substantive: 0,
};

const LABEL_PATTERNS: Array<{ re: RegExp; name: string }> = [
  { re: /^(合同名称|合约名称|文件名称|标题)\s*[：:]/, name: "标题／名称" },
  { re: /^甲方\s*(住所|地址|住址)?\s*[：:]/, name: "甲方地址" },
  { re: /^乙方\s*(住所|地址|住址)?\s*[：:]/, name: "乙方地址" },
  { re: /^(甲方)?\s*法定代表人\s*[：:]/, name: "甲方法定代表人" },
  { re: /^(乙方)?\s*法定代表人\s*[：:]/, name: "乙方法定代表人" },
  { re: /^(甲方)?\s*(联系人|联络人|经办人)\s*[：:]/, name: "甲方联系人" },
  { re: /^(乙方)?\s*(联系人|联络人|经办人)\s*[：:]/, name: "乙方联系人" },
  { re: /^(甲方)?\s*(联系电话|电话|手机|Tel)\s*[：:]/i, name: "甲方电话" },
  { re: /^(乙方)?\s*(联系电话|电话|手机|Tel)\s*[：:]/i, name: "乙方电话" },
  { re: /^甲方\s*[：:]/, name: "甲方" },
  { re: /^乙方\s*[：:]/, name: "乙方" },
  { re: /^(签订日期|签署日期|合同日期|日期)\s*[：:]/, name: "签订日期" },
  { re: /^(合同编号|合约编号|编号)\s*[：:]/, name: "合同编号" },
  { re: /^(交货|交付).{0,6}[：:]/, name: "交货条款" },
  { re: /^(付款|支付|结算).{0,8}[：:]/, name: "付款条款" },
  { re: /统一社会信用代码\s*[：:]/, name: "统一社会信用代码" },
  { re: /地址\s*[：:]/, name: "地址" },
  { re: /数量/, name: "数量" },
  { re: /违约/, name: "违约责任" },
];

const ARTICLE_RE = /^第[一二三四五六七八九十百千零〇两\d]+条/;
const SUBSTANTIVE_HINT_RE =
  /金额|价款|单价|总价|人民币|元|台|数量|税率|违约|解除|诉讼|法院|信用证|交货|交付|验收|所有权|质保|发票|账户|账号|地址|信用代码|期限|工作日|％|%|\d/;

/**
 * Build severity-annotated explanation from line hunks.
 * Every colored span carries a Chinese note (acceptance lock).
 */
export function explainDiffHeuristic(
  chunks: DiffChunk[],
  opts?: { maxBullets?: number },
): DiffExplanation {
  const maxBullets = opts?.maxBullets ?? 12;
  const { spans, bodyParts } = annotateFromChunks(chunks);

  if (spans.length === 0) {
    return {
      bullets: ["原文与签回文字一致，无差异"],
      source: "heuristic",
      overview: { ...EMPTY_OVERVIEW },
      spans: [],
      bodyParts:
        bodyParts.length > 0
          ? bodyParts
          : chunks.length === 0
            ? []
            : chunks.map((c) => ({ kind: "equal" as const, text: c.text })),
    };
  }

  const overview = countOverview(spans);
  const bullets = spans
    .map((s) => formatBullet(s))
    .filter((b, i, arr) => arr.indexOf(b) === i)
    .slice(0, maxBullets);

  return {
    bullets:
      bullets.length > 0
        ? bullets
        : [
            `签回相对原文有文字变更（冲突 ${overview.conflict} · 原文独有 ${overview.aOnly} · 签回另有 ${overview.bHint}）`,
          ],
    source: "heuristic",
    overview,
    spans,
    bodyParts,
  };
}

export function explainDiffFromTexts(
  original: string,
  signed: string,
  opts?: { maxBullets?: number },
): DiffExplanation {
  return explainDiffHeuristic(diffLines(original, signed), opts);
}

/** Compact hunk text for LLM prompts (changed lines only). */
export function formatChangedHunksForPrompt(
  chunks: DiffChunk[],
  maxChars = 12000,
): string {
  const parts: string[] = [];
  for (const c of chunks) {
    if (c.op === "equal") continue;
    const mark = c.op === "add" ? "+" : "−";
    parts.push(
      c.text
        .split("\n")
        .map((line) => `${mark} ${line}`)
        .join("\n"),
    );
  }
  const joined = parts.join("\n---\n");
  if (joined.length <= maxChars) return joined;
  return `${joined.slice(0, maxChars)}\n…（已截断）`;
}

/**
 * Ensure every span has a non-empty Chinese note; fill gaps from heuristic.
 * Used after AI parse so acceptance lock holds.
 */
export function ensureSpanNotes(
  spans: AnnotatedSpan[],
  fallback: AnnotatedSpan[],
): AnnotatedSpan[] {
  if (spans.length === 0) return fallback;
  return spans.map((span, i) => {
    const note = (span.note || "").trim();
    if (note) {
      return {
        ...span,
        note: normalizeNote(span.severity, note),
        aText: span.aText ?? "",
        category: span.category === "format" ? "format" : "substantive",
        severity: normalizeSeverity(span.severity),
      };
    }
    const fb =
      fallback.find(
        (f) =>
          f.severity === span.severity &&
          ((span.aText && f.aText.includes(span.aText.slice(0, 12))) ||
            (span.bText && f.bText?.includes(span.bText.slice(0, 12)))),
      ) || fallback[i];
    const fbNote = fb?.note?.trim();
    return {
      ...span,
      severity: normalizeSeverity(span.severity),
      category: span.category === "format" ? "format" : "substantive",
      aText: span.aText || fb?.aText || "",
      bText: span.bText || fb?.bText,
      note: fbNote
        ? normalizeNote(span.severity, fbNote)
        : defaultNote(span.severity, span.aText || "", span.bText || ""),
    };
  });
}

/** Rebuild body parts from A text + spans when AI only returns spans. */
export function bodyPartsFromSpans(
  original: string,
  spans: AnnotatedSpan[],
  heuristicParts: AnnotatedBodyPart[],
): AnnotatedBodyPart[] {
  if (spans.length === 0) return heuristicParts;
  // Prefer heuristic document order (already aligned to hunks); overlay AI notes by aText match.
  if (heuristicParts.length === 0) {
    return synthesizeBodyFromOriginal(original, spans);
  }
  return heuristicParts.map((part) => {
    if (part.kind === "equal") return part;
    const match = spans.find((s) => {
      if (s.severity !== part.kind) return false;
      if (part.text && s.aText) {
        return (
          part.text.includes(s.aText.slice(0, 16)) ||
          s.aText.includes(part.text.slice(0, 16))
        );
      }
      if (part.kind === "b_hint" && s.bText && part.bText) {
        return (
          part.bText.includes(s.bText.slice(0, 16)) ||
          s.bText.includes(part.bText.slice(0, 16))
        );
      }
      return false;
    });
    if (!match?.note) return part;
    return {
      ...part,
      note: normalizeNote(part.kind, match.note),
      category: match.category,
      bText: match.bText ?? part.bText,
    };
  });
}

export function countOverview(spans: AnnotatedSpan[]): DiffAnnotationOverview {
  const overview = { ...EMPTY_OVERVIEW };
  for (const s of spans) {
    if (s.severity === "conflict") overview.conflict += 1;
    else if (s.severity === "a_only") overview.aOnly += 1;
    else overview.bHint += 1;
    if (s.category === "format") overview.format += 1;
    else overview.substantive += 1;
  }
  return overview;
}

function annotateFromChunks(chunks: DiffChunk[]): {
  spans: AnnotatedSpan[];
  bodyParts: AnnotatedBodyPart[];
} {
  const spans: AnnotatedSpan[] = [];
  const bodyParts: AnnotatedBodyPart[] = [];
  let i = 0;
  while (i < chunks.length) {
    const c = chunks[i];
    if (c.op === "equal") {
      bodyParts.push({ kind: "equal", text: c.text });
      i++;
      continue;
    }
    const removed: string[] = [];
    const added: string[] = [];
    while (i < chunks.length && chunks[i].op === "del") {
      removed.push(...splitKeep(chunks[i].text));
      i++;
    }
    while (i < chunks.length && chunks[i].op === "add") {
      added.push(...splitKeep(chunks[i].text));
      i++;
    }
    if (!removed.length && !added.length) continue;

    const remText = removed.join("\n");
    const addText = added.join("\n");
    const category = classifyCategory(removed, added);

    if (removed.length && added.length) {
      const note = conflictNote(removed, added);
      const span: AnnotatedSpan = {
        severity: "conflict",
        category,
        aText: remText,
        bText: addText,
        note,
      };
      spans.push(span);
      bodyParts.push({
        kind: "conflict",
        text: remText,
        note,
        category,
        bText: addText,
      });
    } else if (removed.length) {
      const note = aOnlyNote(removed);
      const span: AnnotatedSpan = {
        severity: "a_only",
        category,
        aText: remText,
        note,
      };
      spans.push(span);
      bodyParts.push({
        kind: "a_only",
        text: remText,
        note,
        category,
      });
    } else {
      const note = bHintNote(added);
      const span: AnnotatedSpan = {
        severity: "b_hint",
        category,
        aText: "",
        bText: addText,
        note,
      };
      spans.push(span);
      bodyParts.push({
        kind: "b_hint",
        text: "",
        note,
        category,
        bText: addText,
      });
    }
  }
  return { spans, bodyParts };
}

function synthesizeBodyFromOriginal(
  original: string,
  spans: AnnotatedSpan[],
): AnnotatedBodyPart[] {
  const parts: AnnotatedBodyPart[] = [];
  let cursor = 0;
  const text = original.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  for (const span of spans) {
    if (span.severity === "b_hint" && !span.aText) {
      parts.push({
        kind: "b_hint",
        text: "",
        note: span.note,
        category: span.category,
        bText: span.bText,
      });
      continue;
    }
    const needle = span.aText.trim();
    if (!needle) continue;
    const idx = text.indexOf(needle, cursor);
    if (idx < 0) {
      parts.push({
        kind: span.severity,
        text: span.aText,
        note: span.note,
        category: span.category,
        bText: span.bText,
      });
      continue;
    }
    if (idx > cursor) {
      parts.push({ kind: "equal", text: text.slice(cursor, idx) });
    }
    parts.push({
      kind: span.severity,
      text: text.slice(idx, idx + needle.length),
      note: span.note,
      category: span.category,
      bText: span.bText,
    });
    cursor = idx + needle.length;
  }
  if (cursor < text.length) {
    parts.push({ kind: "equal", text: text.slice(cursor) });
  }
  return parts;
}

function classifyCategory(removed: string[], added: string[]): DiffCategory {
  const a = removed.join("\n");
  const b = added.join("\n");
  const compact = (s: string) =>
    s.replace(/\s+/g, "").replace(/[　\t\u3000]/g, "");
  if (compact(a) === compact(b) && a !== b) return "format";

  const stripEnum = (s: string) =>
    s
      .replace(/^[（(]?\d+[）).、．]\s*/gm, "")
      .replace(/^[一二三四五六七八九十]+[、．.]\s*/gm, "")
      .replace(/\s+/g, "");
  if (a && b && stripEnum(a) === stripEnum(b) && stripEnum(a).length > 0) {
    return "format";
  }

  // Whitespace-only / blank line churn
  if (
    (!a.trim() && !b.trim()) ||
    (removed.every((l) => !l.trim()) && added.every((l) => !l.trim()))
  ) {
    return "format";
  }

  if (SUBSTANTIVE_HINT_RE.test(a + b)) return "substantive";
  if (a.length + b.length < 12 && !/[金额台元条款]/.test(a + b)) return "format";
  return "substantive";
}

function conflictNote(removed: string[], added: string[]): string {
  const descriptions = describePair({ removed, added });
  if (descriptions.length === 0) {
    return `【对照签回：「${clip(removed[0] || "", 28)}」对应签回为「${clip(added[0] || "", 28)}」】`;
  }
  // Join clause-level findings so multi-line hunks keep address／联系人 etc.
  const joined = descriptions
    .slice(0, 4)
    .map((d) => d.replace(/^【|】$/g, "").trim())
    .join("；");
  return `【对照签回：${clip(joined, 120)}】`;
}

function aOnlyNote(removed: string[]): string {
  const heading = firstHeading(removed);
  const sample = clip(heading || removed[0] || "相关表述", 36);
  return `【签回无此条款／表述】原文有「${sample}」，签回未见对应内容`;
}

function bHintNote(added: string[]): string {
  const heading = firstHeading(added);
  const sample = clip(heading || added[0] || "相关表述", 40);
  return `【签回另有、原文缺失】${sample}`;
}

function defaultNote(
  severity: DiffSeverity,
  aText: string,
  bText: string,
): string {
  if (severity === "conflict") {
    return `【对照签回：原文「${clip(aText, 24)}」与签回「${clip(bText, 24)}」不一致】`;
  }
  if (severity === "a_only") {
    return `【签回无此条款／表述】原文有「${clip(aText, 36)}」，签回未见对应内容`;
  }
  return `【签回另有、原文缺失】${clip(bText || aText, 40)}`;
}

function normalizeSeverity(s: string): DiffSeverity {
  if (s === "a_only" || s === "a-only" || s === "aOnly") return "a_only";
  if (s === "b_hint" || s === "b-hint" || s === "bHint" || s === "b_only") {
    return "b_hint";
  }
  return "conflict";
}

function normalizeNote(severity: DiffSeverity, note: string): string {
  const t = note.trim();
  if (t.startsWith("【")) return t;
  if (severity === "conflict") return `【对照签回：${t}】`;
  if (severity === "a_only") return `【签回无此条款／表述】${t}`;
  return `【签回另有、原文缺失】${t}`;
}

function formatBullet(span: AnnotatedSpan): string {
  const label =
    span.severity === "conflict"
      ? "冲突"
      : span.severity === "a_only"
        ? "原文独有"
        : "签回另有";
  const cat = span.category === "format" ? "格式" : "实质";
  const core = span.note.replace(/^【[^】]+】/, "").trim() || span.note;
  return `〔${label}·${cat}〕${clip(core, 72)}`;
}

function describePair(pair: ChangePair): string[] {
  const { removed, added } = pair;
  const out: string[] = [];

  if (removed.length === 0 && added.length > 0) {
    const heading = firstHeading(added);
    out.push(
      heading
        ? `签回新增内容（约 ${added.length} 行，含「${clip(heading, 24)}」）`
        : `签回新增约 ${added.length} 行文字`,
    );
    return out;
  }
  if (added.length === 0 && removed.length > 0) {
    const heading = firstHeading(removed);
    out.push(
      heading
        ? `签回删除原文内容（约 ${removed.length} 行，含「${clip(heading, 24)}」）`
        : `签回删除原文约 ${removed.length} 行文字`,
    );
    return out;
  }

  const titleRem = firstTitleLine(removed);
  const titleAdd = firstTitleLine(added);
  if (
    removed.length <= 2 &&
    added.length <= 2 &&
    removed.every((l) => l.length <= 40) &&
    added.every((l) => l.length <= 40) &&
    !hasFieldLabel(removed.join("")) &&
    !hasFieldLabel(added.join("")) &&
    !ARTICLE_RE.test(removed[0] || "") &&
    !ARTICLE_RE.test(added[0] || "")
  ) {
    const a = removed.join("／");
    const b = added.join("／");
    if (a !== b) {
      out.push(`标题／名称：「${clip(a, 28)}」→「${clip(b, 28)}」`);
      return out;
    }
  } else if (titleRem && titleAdd && titleRem !== titleAdd) {
    out.push(`标题／名称：「${clip(titleRem, 28)}」→「${clip(titleAdd, 28)}」`);
  }

  const remLabels = removed.map(detectLabel);
  const addLabels = added.map(detectLabel);
  const remLabelNames = new Set(remLabels.filter(Boolean) as string[]);
  const addLabelNames = new Set(addLabels.filter(Boolean) as string[]);

  if (
    remLabelNames.has("甲方联系人") &&
    (addLabelNames.has("甲方法定代表人") ||
      (added.some((l) => /法人/.test(l)) &&
        !added.some((l) => /联系人|联络人/.test(l))))
  ) {
    out.push("甲方「联系人」改为「法定代表人／法人」相关表述");
  } else if (
    remLabelNames.has("乙方联系人") &&
    (addLabelNames.has("乙方法定代表人") ||
      (added.some((l) => /法人/.test(l)) &&
        !added.some((l) => /联系人|联络人/.test(l))))
  ) {
    out.push("乙方「联系人」改为「法定代表人／法人」相关表述");
  } else if (
    removed.some((l) => /联系人|联络人/.test(l)) &&
    added.some((l) => /法定代表人|法人/.test(l)) &&
    !added.some((l) => /联系人|联络人/.test(l))
  ) {
    out.push("「联系人」改为「法人／法定代表人」相关表述");
  }

  const sharedLabels = [...remLabelNames].filter((n) => addLabelNames.has(n));
  for (const name of sharedLabels) {
    const before = valueAfterLabel(
      removed.find((_, i) => remLabels[i] === name) || "",
    );
    const after = valueAfterLabel(
      added.find((_, i) => addLabels[i] === name) || "",
    );
    if (before && after && before !== after) {
      out.push(`${name}：「${clip(before, 32)}」→「${clip(after, 32)}」`);
    } else if (before !== after) {
      out.push(`${name}有变更`);
    }
  }

  for (const name of remLabelNames) {
    if (!addLabelNames.has(name) && !out.some((b) => b.includes(name))) {
      if (
        (name === "甲方联系人" || name === "乙方联系人") &&
        out.some((b) => b.includes("联系人"))
      ) {
        continue;
      }
      out.push(`签回移除或改写了「${name}」相关内容`);
    }
  }
  for (const name of addLabelNames) {
    if (!remLabelNames.has(name) && !out.some((b) => b.includes(name))) {
      if (
        (name === "甲方法定代表人" || name === "乙方法定代表人") &&
        out.some((b) => b.includes("法人") || b.includes("联系人"))
      ) {
        continue;
      }
      out.push(`签回新增或改写了「${name}」相关内容`);
    }
  }

  const remArticles = removed.filter((l) => ARTICLE_RE.test(l.trim()));
  const addArticles = added.filter((l) => ARTICLE_RE.test(l.trim()));
  if (remArticles.length || addArticles.length) {
    if (remArticles[0] && addArticles[0] && remArticles[0] !== addArticles[0]) {
      out.push(
        `条款标题：「${clip(remArticles[0], 24)}」→「${clip(addArticles[0], 24)}」`,
      );
    } else if (remArticles[0] && !addArticles[0]) {
      out.push(`涉及条款「${clip(remArticles[0], 24)}」有删改`);
    } else if (addArticles[0] && !remArticles[0]) {
      out.push(`涉及条款「${clip(addArticles[0], 24)}」有增改`);
    }
  }

  const remLong = removed.filter(
    (l) =>
      !hasFieldLabel(l) &&
      (l.length >= 28 || /^(鉴于|兹|双方就|为明确)/.test(l)),
  );
  const addLong = added.filter(
    (l) =>
      !hasFieldLabel(l) &&
      (l.length >= 28 || /^(鉴于|兹|双方就|为明确)/.test(l)),
  );
  const remBody = remLong.filter((l) => l !== titleRem);
  const addBody = addLong.filter((l) => l !== titleAdd);
  if (remBody.length || addBody.length) {
    const remLen = remBody.reduce((n, l) => n + l.length, 0);
    const addLen = addBody.reduce((n, l) => n + l.length, 0);
    if (remLen > 0 && addLen === 0) {
      out.push("序言／长段落被删除或大幅缩短");
    } else if (addLen > 0 && remLen === 0) {
      out.push("序言／长段落有新增");
    } else if (addLen + 8 < remLen * 0.85) {
      out.push("序言／段落文字缩短");
    } else if (remLen + 8 < addLen * 0.85) {
      out.push("序言／段落文字加长");
    } else if (remBody[0] && addBody[0] && remBody[0] !== addBody[0]) {
      out.push("序言／段落表述有改写");
    }
  }

  if (out.length === 0) {
    const sampleRem = removed[0] ? clip(removed[0], 20) : "";
    const sampleAdd = added[0] ? clip(added[0], 20) : "";
    if (sampleRem && sampleAdd) {
      out.push(`文字改写：「${sampleRem}」→「${sampleAdd}」`);
    } else {
      out.push(
        `局部文字变更（删 ${removed.length} 行／增 ${added.length} 行）`,
      );
    }
  }

  return out;
}

function splitKeep(text: string): string[] {
  return text.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
}

function clip(s: string, max: number): string {
  const t = s.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  return `${t.slice(0, Math.max(0, max - 1))}…`;
}

function hasFieldLabel(text: string): boolean {
  return detectLabel(text) != null || /[：:]/.test(text.slice(0, 20));
}

function detectLabel(line: string): string | null {
  const t = line.trim();
  for (const { re, name } of LABEL_PATTERNS) {
    if (re.test(t)) return name;
  }
  return null;
}

function valueAfterLabel(line: string): string {
  const m = line.match(/[：:]\s*(.*)$/);
  return (m?.[1] || "").trim();
}

function firstHeading(lines: string[]): string | null {
  for (const line of lines) {
    const t = line.trim();
    if (!t) continue;
    if (ARTICLE_RE.test(t)) return t;
    if (t.length <= 32 && !hasFieldLabel(t)) return t;
  }
  return lines.find((l) => l.trim())?.trim() ?? null;
}

function firstTitleLine(lines: string[]): string | null {
  for (const line of lines) {
    const t = line.trim();
    if (!t) continue;
    if (hasFieldLabel(t) || ARTICLE_RE.test(t)) continue;
    if (t.length > 40) continue;
    if (/合同|协议|合约|补充/.test(t) || t.length <= 24) {
      return t;
    }
  }
  return null;
}
