/**
 * Shared before → after titles for update-log field diffs.
 * Example: `可售数量 : 8 -> 256`
 */

export const LOG_DIFF_VALUE_MAX = 80;
export const EMPTY_LOG_VALUE = "（空）";

/** Collapse whitespace and cap long values for timeline titles. */
export function truncateLogValue(
  value: string,
  max: number = LOG_DIFF_VALUE_MAX,
): string {
  const singleLine = value.replace(/\s+/g, " ").trim();
  if (singleLine.length <= max) return singleLine;
  const keep = Math.max(1, max - 1);
  return `${singleLine.slice(0, keep)}…`;
}

/** Display token for a stored/raw value; empty → `（空）`. */
export function displayLogValue(
  value: string | number | null | undefined,
): string {
  if (value == null) return EMPTY_LOG_VALUE;
  const text = String(value);
  if (text.trim() === "") return EMPTY_LOG_VALUE;
  return text;
}

/** `可售数量 : 8 -> 256` — truncates each side. */
export function formatFieldDiffTitle(
  label: string,
  fromDisplay: string,
  toDisplay: string,
): string {
  return `${label} : ${truncateLogValue(fromDisplay)} -> ${truncateLogValue(toDisplay)}`;
}
