/**
 * Brand／型号／内存 default + match wildcard token.
 * Empty／whitespace is treated the same as 「无指定」.
 */

export const UNSPECIFIED_FIELD_VALUE = "无指定";

const WILDCARD_TOKENS = new Set([
  "",
  UNSPECIFIED_FIELD_VALUE.toLowerCase(),
  "any",
  "任意",
  "*",
]);

/** Normalize for compare: trim + lower-case. */
export function normalizeFieldToken(value: string | null | undefined): string {
  return (value ?? "").trim().toLowerCase();
}

/** True when value is empty or an explicit wildcard (无指定／ANY／任意／*). */
export function isUnspecifiedOrWildcard(
  value: string | null | undefined,
): boolean {
  return WILDCARD_TOKENS.has(normalizeFieldToken(value));
}

/**
 * Form／persist helper: blank → 「无指定」; otherwise trimmed text.
 * Keeps free-text entries intact.
 */
export function normalizeBrandModelMemory(
  value: string | null | undefined,
): string {
  const trimmed = (value ?? "").trim();
  return trimmed.length > 0 ? trimmed : UNSPECIFIED_FIELD_VALUE;
}

/** Drop wildcard tokens from auto-title product segments. */
export function displayProductToken(
  value: string | null | undefined,
): string | null {
  const trimmed = (value ?? "").trim();
  if (!trimmed || isUnspecifiedOrWildcard(trimmed)) return null;
  return trimmed;
}
