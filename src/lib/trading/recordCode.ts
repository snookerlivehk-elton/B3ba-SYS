/**
 * Human-friendly immutable record codes:
 * Supply S00001… · Customer D00001… · Party C00001…
 */

import type { Prisma } from "@prisma/client";

export type RecordCodeKind = "supply" | "customer" | "party";

export const RECORD_CODE_PREFIX: Record<RecordCodeKind, string> = {
  supply: "S",
  customer: "D",
  party: "C",
};

export const RECORD_CODE_PAD = 5;

export function formatRecordCode(kind: RecordCodeKind, n: number): string {
  if (!Number.isInteger(n) || n < 1) {
    throw new Error(`record code sequence must be a positive integer, got ${n}`);
  }
  const prefix = RECORD_CODE_PREFIX[kind];
  return `${prefix}${String(n).padStart(RECORD_CODE_PAD, "0")}`;
}

/** Parse trailing digits from an existing code (S00012 → 12). */
export function parseRecordCodeSeq(
  kind: RecordCodeKind,
  code: string | null | undefined,
): number | null {
  const raw = String(code ?? "").trim().toUpperCase();
  const prefix = RECORD_CODE_PREFIX[kind];
  if (!raw.startsWith(prefix)) return null;
  const digits = raw.slice(prefix.length);
  if (!/^\d+$/.test(digits)) return null;
  const n = Number.parseInt(digits, 10);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/**
 * Allocate the next code inside an open Prisma transaction.
 * Uses RecordCodeCounter row lock via UPDATE … RETURNING semantics.
 */
export async function allocateNextRecordCode(
  kind: RecordCodeKind,
  tx: Prisma.TransactionClient,
): Promise<string> {
  await tx.recordCodeCounter.upsert({
    where: { id: kind },
    create: { id: kind, nextValue: 1 },
    update: {},
  });

  const updated = await tx.recordCodeCounter.update({
    where: { id: kind },
    data: { nextValue: { increment: 1 } },
  });

  const seq = updated.nextValue - 1;
  return formatRecordCode(kind, seq);
}
