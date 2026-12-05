import type { PackageTag } from "@prisma/client";
import { packageTagLabel } from "./packageTag";
import { formatPriceRangeWan } from "./supplyFields";

export type AutoTitleInput = {
  packageTag?: PackageTag | null;
  brand?: string | null;
  model?: string | null;
  nicLabel?: string | null;
  tradeLocations?: string[] | null;
  quoteMin?: number | null;
  quoteMax?: number | null;
  /** @deprecated prefer quoteMin／quoteMax */
  quote?: number | null;
  currency?: string | null;
};

function clean(value: string | null | undefined): string {
  return (value ?? "").trim();
}

/** Title: package tag first · brand&model&nic · locations · quote（万） */
export function buildAutoTitle(input: AutoTitleInput): string {
  const parts: string[] = [];

  const tag = packageTagLabel(input.packageTag);
  if (tag) parts.push(tag);

  const product = [clean(input.brand), clean(input.model), clean(input.nicLabel)]
    .filter(Boolean)
    .join(" ");
  if (product) parts.push(product);

  const locs = (input.tradeLocations ?? [])
    .map((l) => clean(l))
    .filter(Boolean);
  if (locs.length > 0) parts.push(locs.join("/"));

  const quoteMin = input.quoteMin ?? input.quote ?? null;
  const quoteMax = input.quoteMax ?? null;
  const quotePart = formatPriceRangeWan(quoteMin, quoteMax, input.currency);
  if (quotePart) parts.push(quotePart);

  return parts.join(" · ");
}
