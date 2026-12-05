/**
 * Historical distinct values per field — used as dropdown options + AI mapping hints.
 */

export const TRADE_LOCATION_PRESETS = [
  "深圳",
  "香港",
  "上海",
  "广州",
  "北京",
  "新加坡",
  "海外",
] as const;

export const PAYMENT_METHOD_PRESETS = [
  "TT",
  "LC",
  "现金",
  "USDT",
  "支付宝",
  "微信",
] as const;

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

export function mergeFieldLexicon(
  base: FieldLexicon,
  historical: Partial<FieldLexicon>,
): FieldLexicon {
  return {
    brands: uniqSorted([...(base.brands ?? []), ...(historical.brands ?? [])]),
    models: uniqSorted([...(base.models ?? []), ...(historical.models ?? [])]),
    nicLabels: uniqSorted([
      ...(base.nicLabels ?? []),
      ...(historical.nicLabels ?? []),
    ]),
    tradeLocations: uniqSorted([
      ...TRADE_LOCATION_PRESETS,
      ...(base.tradeLocations ?? []),
      ...(historical.tradeLocations ?? []),
    ]),
    paymentMethods: uniqSorted([
      ...PAYMENT_METHOD_PRESETS,
      ...(base.paymentMethods ?? []),
      ...(historical.paymentMethods ?? []),
    ]),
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
