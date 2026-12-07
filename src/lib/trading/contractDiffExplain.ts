import { diffLines, type DiffChunk } from "@/lib/trading/textDiff";

export type DiffExplanationSource = "ai" | "heuristic";

export type DiffExplanation = {
  bullets: string[];
  source: DiffExplanationSource;
  model?: string | null;
  note?: string;
};

type ChangePair = {
  removed: string[];
  added: string[];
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
];

const ARTICLE_RE = /^第[一二三四五六七八九十百千零〇两\d]+条/;

/**
 * Build a short Chinese bullet list of clause-level changes from line hunks.
 * Deterministic fallback when OpenRouter is unavailable.
 */
export function explainDiffHeuristic(
  chunks: DiffChunk[],
  opts?: { maxBullets?: number },
): DiffExplanation {
  const maxBullets = opts?.maxBullets ?? 10;
  const pairs = collectChangePairs(chunks);
  if (pairs.length === 0) {
    return { bullets: ["原文与签回文字一致，无差异"], source: "heuristic" };
  }

  const bullets: string[] = [];
  const seen = new Set<string>();

  for (const pair of pairs) {
    if (bullets.length >= maxBullets) break;
    for (const bullet of describePair(pair)) {
      if (bullets.length >= maxBullets) break;
      if (seen.has(bullet)) continue;
      seen.add(bullet);
      bullets.push(bullet);
    }
  }

  if (bullets.length === 0) {
    const added = pairs.reduce((n, p) => n + p.added.length, 0);
    const removed = pairs.reduce((n, p) => n + p.removed.length, 0);
    bullets.push(`签回相对原文有文字变更（约删除 ${removed} 行、新增 ${added} 行）`);
  }

  return { bullets, source: "heuristic" };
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

function collectChangePairs(chunks: DiffChunk[]): ChangePair[] {
  const pairs: ChangePair[] = [];
  let i = 0;
  while (i < chunks.length) {
    const c = chunks[i];
    if (c.op === "equal") {
      i++;
      continue;
    }
    const removed: string[] = [];
    const added: string[] = [];
    while (i < chunks.length && chunks[i].op === "del") {
      removed.push(...nonEmptyLines(chunks[i].text));
      i++;
    }
    while (i < chunks.length && chunks[i].op === "add") {
      added.push(...nonEmptyLines(chunks[i].text));
      i++;
    }
    if (removed.length || added.length) {
      pairs.push({ removed, added });
    }
  }
  return pairs;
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

  // Title-like short swap: whole hunk is a short rename, or first lines look like titles.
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

  // Field label replacements / value changes.
  const remLabels = removed.map(detectLabel);
  const addLabels = added.map(detectLabel);
  const remLabelNames = new Set(remLabels.filter(Boolean) as string[]);
  const addLabelNames = new Set(addLabels.filter(Boolean) as string[]);

  // 联系人 → 法人 style renames across the hunk.
  if (
    remLabelNames.has("甲方联系人") &&
    (addLabelNames.has("甲方法定代表人") ||
      added.some((l) => /法人/.test(l)) && !added.some((l) => /联系人|联络人/.test(l)))
  ) {
    out.push("甲方「联系人」改为「法定代表人／法人」相关表述");
  } else if (
    remLabelNames.has("乙方联系人") &&
    (addLabelNames.has("乙方法定代表人") ||
      added.some((l) => /法人/.test(l)) && !added.some((l) => /联系人|联络人/.test(l)))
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
      // Skip if already covered by 联系人→法人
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

  // Article / section heading changes.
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

  // Preamble / long paragraph shorten/lengthen.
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
  // Exclude lines already counted as title.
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

function nonEmptyLines(text: string): string[] {
  return text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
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
    if (ARTICLE_RE.test(line)) return line;
    if (line.length <= 32 && !hasFieldLabel(line)) return line;
  }
  return lines[0] ?? null;
}

/** Likely contract title: short, no field label, often contains 合同／协议. */
function firstTitleLine(lines: string[]): string | null {
  for (const line of lines) {
    if (hasFieldLabel(line) || ARTICLE_RE.test(line)) continue;
    if (line.length > 40) continue;
    if (/合同|协议|合约|补充/.test(line) || line.length <= 24) {
      return line;
    }
  }
  return null;
}
