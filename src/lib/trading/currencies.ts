/**
 * Supply／Customer currency multi-select helpers.
 * Dictionary codes come from CurrencyDict (SYS_ADMIN).
 */

const DEFAULT_CURRENCY = "CNY";

function uniqPreserve(values: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of values) {
    const code = raw.trim().toUpperCase();
    if (!code || seen.has(code)) continue;
    seen.add(code);
    out.push(code);
  }
  return out;
}

/** Normalize multi currency codes; empty → [CNY]. */
export function normalizeCurrencies(
  values: string[] | null | undefined,
): string[] {
  const out = uniqPreserve(values ?? []);
  return out.length > 0 ? out : [DEFAULT_CURRENCY];
}

/** Accept legacy single string or array. */
export function currenciesFromLegacy(
  currencies?: string[] | null,
  currency?: string | null,
): string[] {
  if (currencies && currencies.length > 0) {
    return normalizeCurrencies(currencies);
  }
  if (currency && currency.trim()) {
    return normalizeCurrencies([currency]);
  }
  return [DEFAULT_CURRENCY];
}

/** Display join: CNY、HKD */
export function formatCurrencies(
  values: string[] | null | undefined,
): string {
  const list = normalizeCurrencies(values);
  return list.join("、");
}

/** Primary currency for package sync / single-slot consumers. */
export function primaryCurrency(
  values: string[] | null | undefined,
): string {
  return normalizeCurrencies(values)[0] ?? DEFAULT_CURRENCY;
}
