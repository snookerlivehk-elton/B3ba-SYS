/**
 * Brand／型号／内存 default + match wildcard token.
 * Empty／whitespace is treated the same as 「無指定」.
 * Legacy 「无指定」／ANY／任意／* also count as wildcards.
 */

export const UNSPECIFIED_FIELD_VALUE = "無指定";

/** Older simplified spelling that may exist in draft data. */
export const UNSPECIFIED_FIELD_VALUE_LEGACY_SIMPLIFIED = "无指定";

const WILDCARD_TOKENS = new Set([
  "",
  UNSPECIFIED_FIELD_VALUE.toLowerCase(),
  UNSPECIFIED_FIELD_VALUE_LEGACY_SIMPLIFIED.toLowerCase(),
  "any",
  "任意",
  "*",
]);

/** Normalize for compare: trim + lower-case. */
export function normalizeFieldToken(value: string | null | undefined): string {
  return (value ?? "").trim().toLowerCase();
}

/** True when value is empty or an explicit wildcard (無指定／无指定／ANY／任意／*). */
export function isUnspecifiedOrWildcard(
  value: string | null | undefined,
): boolean {
  return WILDCARD_TOKENS.has(normalizeFieldToken(value));
}

/**
 * Form／persist helper: blank → 「無指定」; otherwise trimmed text.
 * Also canonicalizes legacy 「无指定」／ANY／任意／* → 「無指定」.
 * Keeps free-text product entries intact.
 */
export function normalizeBrandModelMemory(
  value: string | null | undefined,
): string {
  const trimmed = (value ?? "").trim();
  if (!trimmed || isUnspecifiedOrWildcard(trimmed)) {
    return UNSPECIFIED_FIELD_VALUE;
  }
  return trimmed;
}

/** Drop wildcard tokens from auto-title product segments. */
export function displayProductToken(
  value: string | null | undefined,
): string | null {
  const trimmed = (value ?? "").trim();
  if (!trimmed || isUnspecifiedOrWildcard(trimmed)) return null;
  return trimmed;
}
