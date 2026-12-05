import type { PackageTag } from "@prisma/client";
import { packageTagLabel } from "./packageTag";

export type AutoTitleInput = {
  packageTag?: PackageTag | null;
  brand?: string | null;
  model?: string | null;
  nicLabel?: string | null;
  tradeLocations?: string[] | null;
  quote?: number | null;
  currency?: string | null;
};

function clean(value: string | null | undefined): string {
  return (value ?? "").trim();
}

/** Title: package tag first · brand&model&nic · locations · quote */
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

  if (input.quote != null && Number.isFinite(input.quote)) {
    const cur = clean(input.currency) || "CNY";
    parts.push(`${input.quote} ${cur}`);
  }

  return parts.join(" · ");
}
