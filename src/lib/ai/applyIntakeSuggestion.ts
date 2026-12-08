import type { PackageTag } from "@prisma/client";
import { buildAutoTitle } from "@/lib/trading/autoTitle";
import { parsePackageTag } from "@/lib/trading/packageTag";
import { mapLegacyPaymentMethod } from "@/lib/trading/settingsTradeTerms";
import type { IntakeFillSuggestion } from "./intakeFill";

/** Normalize AI / paste tokens onto checkbox option values (TradeTermDict codes). */
export function matchMultiSelectValues(
  selected: string[],
  options: string[],
): { matched: string[]; unmatched: string[] } {
  const optionSet = new Set(options);
  const matched: string[] = [];
  const unmatched: string[] = [];
  const seen = new Set<string>();

  for (const raw of selected) {
    const mapped = mapLegacyPaymentMethod(raw);
    const hit =
      (optionSet.has(mapped) && mapped) ||
      (optionSet.has(raw) && raw) ||
      options.find(
        (opt) =>
          opt === mapped ||
          opt === raw ||
          mapLegacyPaymentMethod(opt) === mapped ||
          opt.toLowerCase() === raw.toLowerCase() ||
          opt.toLowerCase() === mapped.toLowerCase(),
      );

    if (hit) {
      if (!seen.has(hit)) {
        seen.add(hit);
        matched.push(hit);
      }
    } else if (mapped && !seen.has(mapped)) {
      seen.add(mapped);
      unmatched.push(mapped);
    }
  }

  return { matched, unmatched };
}

/** Build auto title from an intake suggestion (same builder as save actions). */
export function titleFromIntakeSuggestion(
  suggestion: IntakeFillSuggestion,
): string {
  return buildAutoTitle({
    packageTag: (suggestion.packageTag ?? null) as PackageTag | null,
    brand: suggestion.brand,
    model: suggestion.model,
    nicLabel: suggestion.nicLabel,
    tradeLocations: suggestion.tradeLocations,
    quoteMin: suggestion.quoteMin,
    quoteMax: suggestion.quoteMax,
    currencies: suggestion.currencies,
    currency: suggestion.currency,
  });
}

/** Merge suggestion onto current form snapshot, then build title. */
export function titleAfterIntakeApply(
  suggestion: IntakeFillSuggestion,
  current?: {
    packageTag?: string | null;
    brand?: string | null;
    model?: string | null;
    nicLabel?: string | null;
    tradeLocations?: string[];
    quoteMin?: number | null;
    quoteMax?: number | null;
    currencies?: string[];
    currency?: string | null;
  },
): string {
  return buildAutoTitle({
    packageTag:
      suggestion.packageTag ??
      parsePackageTag(current?.packageTag) ??
      null,
    brand: suggestion.brand ?? current?.brand ?? null,
    model: suggestion.model ?? current?.model ?? null,
    nicLabel: suggestion.nicLabel ?? current?.nicLabel ?? null,
    tradeLocations:
      suggestion.tradeLocations && suggestion.tradeLocations.length > 0
        ? suggestion.tradeLocations
        : (current?.tradeLocations ?? []),
    quoteMin: suggestion.quoteMin ?? current?.quoteMin ?? null,
    quoteMax: suggestion.quoteMax ?? current?.quoteMax ?? null,
    currencies:
      suggestion.currencies && suggestion.currencies.length > 0
        ? suggestion.currencies
        : (current?.currencies ?? undefined),
    currency: suggestion.currency ?? current?.currency ?? null,
  });
}
