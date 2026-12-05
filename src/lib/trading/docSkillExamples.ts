/**
 * P3 skill library: finalized DocDraft → DocSkillExample few-shots
 * for the same template type on the next generate.
 */

import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";

type DbClient = Prisma.TransactionClient | typeof prisma;

export type DocSkillSnippet = {
  id: string;
  title: string | null;
  briefText: string | null;
  bodyText: string;
  createdAt: Date;
};

const DEFAULT_FEW_SHOT_N = 3;
const DEFAULT_SNIPPET_MAX_CHARS = 2400;

/** Top N finalized examples to inject (env AI_DOC_SKILL_FEW_SHOT_N). */
export function resolveDocSkillFewShotN(
  raw: string | undefined = process.env.AI_DOC_SKILL_FEW_SHOT_N,
): number {
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return DEFAULT_FEW_SHOT_N;
  return Math.min(Math.floor(n), 10);
}

/** Per-example body char cap for prompt injection. */
export function resolveDocSkillSnippetMaxChars(
  raw: string | undefined = process.env.AI_DOC_SKILL_SNIPPET_MAX_CHARS,
): number {
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 200) return DEFAULT_SNIPPET_MAX_CHARS;
  return Math.min(Math.floor(n), 12000);
}

export function truncateSkillBody(
  body: string,
  maxChars = resolveDocSkillSnippetMaxChars(),
): string {
  const text = (body ?? "").trim();
  if (text.length <= maxChars) return text;
  return `${text.slice(0, maxChars).trimEnd()}\n…（截断）`;
}

/** Format Top N snippets for the text-model user prompt. */
export function formatDocSkillFewShots(
  examples: DocSkillSnippet[],
  maxChars = resolveDocSkillSnippetMaxChars(),
): string {
  if (!examples.length) return "";
  const blocks = examples.map((ex, i) => {
    const title = ex.title?.trim() || `样例 ${i + 1}`;
    const brief = ex.briefText?.trim();
    const body = truncateSkillBody(ex.bodyText, maxChars);
    const lines = [`### 样例 ${i + 1}：${title}`];
    if (brief) lines.push(`需求说明：\n${brief}`);
    lines.push(`定稿正文：\n${body}`);
    return lines.join("\n");
  });
  return [
    "Finalized style examples for this template (few-shot; match tone／structure, not copy facts):",
    ...blocks,
  ].join("\n\n");
}

/** Load newest active finalized examples for a template (Top N). */
export async function loadTopDocSkillExamples(
  templateId: string,
  limit = resolveDocSkillFewShotN(),
): Promise<DocSkillSnippet[]> {
  if (!templateId || limit <= 0) return [];
  const rows = await prisma.docSkillExample.findMany({
    where: {
      templateId,
      isActive: true,
      bodyText: { not: "" },
    },
    orderBy: { createdAt: "desc" },
    take: limit,
    select: {
      id: true,
      title: true,
      briefText: true,
      bodyText: true,
      createdAt: true,
    },
  });
  return rows;
}

/** Persist／refresh a skill example from a finalized draft (idempotent by draft). */
export async function saveDocSkillExampleFromFinal(
  args: {
    templateId: string;
    draftId: string;
    title: string | null;
    briefText: string;
    bodyText: string;
    tags?: string[];
  },
  db: DbClient = prisma,
): Promise<{ id: string; created: boolean }> {
  const bodyText = args.bodyText.trim();
  if (!bodyText) {
    throw new Error("定稿正文为空，无法写入技能样例");
  }

  const existing = await db.docSkillExample.findUnique({
    where: { sourceDraftId: args.draftId },
    select: { id: true },
  });

  if (existing) {
    await db.docSkillExample.update({
      where: { id: existing.id },
      data: {
        templateId: args.templateId,
        title: args.title,
        briefText: args.briefText || null,
        bodyText,
        tags: args.tags ?? ["finalized"],
        isActive: true,
      },
    });
    return { id: existing.id, created: false };
  }

  const created = await db.docSkillExample.create({
    data: {
      templateId: args.templateId,
      sourceDraftId: args.draftId,
      title: args.title,
      briefText: args.briefText || null,
      bodyText,
      tags: args.tags ?? ["finalized"],
      isActive: true,
    },
    select: { id: true },
  });
  return { id: created.id, created: true };
}
