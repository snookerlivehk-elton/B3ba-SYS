/**
 * Historical distinct values per field — used as dropdown options + AI mapping hints.
 * tradeLocations: fixed 国内／香港／海外 only.
 * paymentMethods: TradeTermDict codes (defaults below; DB overrides via loadFieldLexicon).
 */

import { TRADE_LOCATION_OPTIONS } from "./tradeLocations";
import { DEFAULT_PAYMENT_METHOD_CODES } from "./settingsTradeTerms";

export const TRADE_LOCATION_PRESETS = TRADE_LOCATION_OPTIONS;

export const PAYMENT_METHOD_PRESETS = DEFAULT_PAYMENT_METHOD_CODES;

export type FieldLexicon = {
  brands: string[];
  models: string[];
  nicLabels: string[];
  tradeLocations: string[];
  paymentMethods: string[];
};

export function emptyFieldLexicon(): FieldLexicon {
  return {
    brands: [],
    models: [],
    nicLabels: [],
    tradeLocations: [...TRADE_LOCATION_PRESETS],
    paymentMethods: [...PAYMENT_METHOD_PRESETS],
  };
}

function uniqSorted(values: Iterable<string | null | undefined>): string[] {
  const set = new Set<string>();
  for (const v of values) {
    const t = (v ?? "").trim();
    if (t) set.add(t);
  }
  return [...set].sort((a, b) => a.localeCompare(b, "zh-Hans"));
}

/**
 * Merge historical brand/model/nic into lexicon.
 * Locations stay fixed; payment methods stay as provided on `base`
 * (TradeTermDict), not expanded with free-text history.
 */
export function mergeFieldLexicon(
  base: FieldLexicon,
  historical: Partial<FieldLexicon>,
): FieldLexicon {
  const paymentMethods =
    (base.paymentMethods?.length ?? 0) > 0
      ? [...base.paymentMethods]
      : [...PAYMENT_METHOD_PRESETS];

  return {
    brands: uniqSorted([...(base.brands ?? []), ...(historical.brands ?? [])]),
    models: uniqSorted([...(base.models ?? []), ...(historical.models ?? [])]),
    nicLabels: uniqSorted([
      ...(base.nicLabels ?? []),
      ...(historical.nicLabels ?? []),
    ]),
    tradeLocations: [...TRADE_LOCATION_PRESETS],
    paymentMethods,
  };
}

/** Flatten multi-value columns into distinct strings. */
export function flattenStringArrays(
  rows: Array<string[] | null | undefined>,
): string[] {
  const out: string[] = [];
  for (const row of rows) {
    if (!row) continue;
    for (const v of row) out.push(v);
  }
  return uniqSorted(out);
}

export function parseMultiSelectForm(
  formData: FormData,
  key: string,
  customKey?: string,
): string[] {
  const selected = formData
    .getAll(key)
    .map((v) => String(v).trim())
    .filter(Boolean);
  const customRaw = customKey
    ? String(formData.get(customKey) || "")
        .split(/[,，;；\n]+/)
        .map((s) => s.trim())
        .filter(Boolean)
    : [];
  return uniqSorted([...selected, ...customRaw]);
}
