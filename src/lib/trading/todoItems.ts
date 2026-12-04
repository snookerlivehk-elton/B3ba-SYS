/**
 * 待办 list rules (Snooker 2026-12-05):
 * - Stale: Supply CURRENT/HOT or Customer REAL/GENERAL with no substantive
 *   content/status update for ≥7 days.
 * - Incomplete: isIncomplete supplies/customers (any status).
 *
 * Activity clock: prefer `lastTimelineAt` (bumped by appendUpdateLog on
 * content/status/note/attachment events). Fall back to `updatedAt`, then
 * `createdAt`, when timeline is null.
 */

export const TODO_STALE_DAYS = 7;

export type TodoFilter = "all" | "stale" | "incomplete";

export type TodoKind = "supply" | "customer";

export type TodoReason = "stale" | "incomplete";

export type TodoCandidate = {
  id: string;
  kind: TodoKind;
  status: string;
  isIncomplete: boolean;
  lastTimelineAt: Date | null;
  updatedAt: Date;
  createdAt: Date;
};

export type TodoItem = TodoCandidate & {
  reasons: TodoReason[];
  lastActivityAt: Date;
  staleDays: number | null;
};

const STALE_SUPPLY = new Set(["CURRENT", "HOT"]);
const STALE_CUSTOMER = new Set(["REAL", "GENERAL"]);

export function parseTodoFilter(raw: string | null | undefined): TodoFilter {
  if (raw === "stale" || raw === "incomplete") return raw;
  return "all";
}

export function lastActivityAt(row: {
  lastTimelineAt: Date | null;
  updatedAt: Date;
  createdAt: Date;
}): Date {
  return row.lastTimelineAt ?? row.updatedAt ?? row.createdAt;
}

export function isStaleEligible(kind: TodoKind, status: string): boolean {
  if (kind === "supply") return STALE_SUPPLY.has(status);
  return STALE_CUSTOMER.has(status);
}

export function classifyTodoItem(
  row: TodoCandidate,
  now: Date = new Date(),
  staleDays: number = TODO_STALE_DAYS,
): TodoItem | null {
  const activity = lastActivityAt(row);
  const ageMs = now.getTime() - activity.getTime();
  const thresholdMs = staleDays * 24 * 60 * 60 * 1000;
  const stale =
    isStaleEligible(row.kind, row.status) && ageMs >= thresholdMs;
  const incomplete = row.isIncomplete;

  if (!stale && !incomplete) return null;

  const reasons: TodoReason[] = [];
  if (stale) reasons.push("stale");
  if (incomplete) reasons.push("incomplete");

  return {
    ...row,
    reasons,
    lastActivityAt: activity,
    staleDays: stale
      ? Math.floor(ageMs / (24 * 60 * 60 * 1000))
      : null,
  };
}

export function matchesTodoFilter(
  item: TodoItem,
  filter: TodoFilter,
): boolean {
  if (filter === "stale") return item.reasons.includes("stale");
  if (filter === "incomplete") return item.reasons.includes("incomplete");
  return true;
}

export function sortTodoItems(items: TodoItem[]): TodoItem[] {
  return [...items].sort((a, b) => {
    const aTime = a.lastActivityAt.getTime();
    const bTime = b.lastActivityAt.getTime();
    if (aTime !== bTime) return aTime - bTime;
    return a.id.localeCompare(b.id);
  });
}

export function buildTodoItems(
  rows: TodoCandidate[],
  options: {
    now?: Date;
    filter?: TodoFilter;
    staleDays?: number;
  } = {},
): TodoItem[] {
  const now = options.now ?? new Date();
  const filter = options.filter ?? "all";
  const staleDays = options.staleDays ?? TODO_STALE_DAYS;

  const classified = rows
    .map((row) => classifyTodoItem(row, now, staleDays))
    .filter((item): item is TodoItem => item != null)
    .filter((item) => matchesTodoFilter(item, filter));

  return sortTodoItems(classified);
}
