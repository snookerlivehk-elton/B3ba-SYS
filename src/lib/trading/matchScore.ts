/**
 * Supply ↔ Customer soft match scorer (MVP).
 * Offline-collect mismatch demotes; never hard-excludes.
 * Incomplete records: no extra penalty (prefs).
 * Brand／型号／内存: either side 「無指定」／empty／ANY = wildcard.
 * Currencies: multi-select overlap (like payment methods).
 */

import type { PackageTag } from "@prisma/client";
import { isUnspecifiedOrWildcard } from "./unspecifiedField";

export const MATCH_SCORER_VERSION = "mvp-2";

export const DEFAULT_MATCH_TOP_N = 8;

/** Points / demotions for each dimension. */
export const MATCH_WEIGHTS = {
  packageTag: 20,
  locationsMax: 20,
  brand: 15,
  model: 15,
  memory: 10,
  paymentMax: 15,
  currency: 10,
  offlineAlignBothYes: 10,
  offlineAlignBothNo: 5,
  /** Customer needs代收 but supply cannot — demote, keep in list. */
  offlineMismatchDemote: -15,
} as const;

export type MatchScoreSide = {
  packageTag?: PackageTag | null;
  tradeLocations?: string[] | null;
  brand?: string | null;
  model?: string | null;
  nicLabel?: string | null;
  paymentMethods?: string[] | null;
  /** Multi currency codes */
  currencies?: string[] | null;
  /** @deprecated prefer currencies */
  currency?: string | null;
  /** Supply: 可代收；Customer: 需要代收 */
  offlineCollect?: boolean | null;
};

export type MatchScoreBreakdown = {
  packageTag: number;
  locations: number;
  brand: number;
  model: number;
  memory: number;
  payment: number;
  currency: number;
  offlineCollect: number;
};

export type MatchScoreResult = {
  score: number;
  breakdown: MatchScoreBreakdown;
  scorerVersion: string;
};

function norm(value: string | null | undefined): string {
  return (value ?? "").trim().toLowerCase();
}

/** @deprecated use isUnspecifiedOrWildcard — kept for existing imports／tests. */
export function isAnyToken(value: string | null | undefined): boolean {
  return isUnspecifiedOrWildcard(value);
}

function setFromList(values: string[] | null | undefined): Set<string> {
  const out = new Set<string>();
  for (const raw of values ?? []) {
    const v = norm(raw);
    if (v) out.add(v);
  }
  return out;
}

function currenciesFromSide(side: MatchScoreSide): Set<string> {
  if (side.currencies && side.currencies.length > 0) {
    return setFromList(side.currencies);
  }
  if (side.currency) return setFromList([side.currency]);
  return new Set();
}

function overlapRatio(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let hit = 0;
  for (const x of a) {
    if (b.has(x)) hit += 1;
  }
  if (hit === 0) return 0;
  const union = new Set([...a, ...b]).size;
  return union === 0 ? 0 : hit / union;
}

/**
 * Brand／model／memory match.
 * Either side unspecified／wildcard → full points (including both unspecified).
 */
function textMatchScore(
  supplyVal: string | null | undefined,
  customerVal: string | null | undefined,
  fullPoints: number,
): number {
  if (isUnspecifiedOrWildcard(supplyVal) || isUnspecifiedOrWildcard(customerVal)) {
    return fullPoints;
  }
  const c = norm(customerVal);
  const s = norm(supplyVal);
  if (c === s) return fullPoints;
  // Soft: substring either way
  if (c.includes(s) || s.includes(c)) return Math.round(fullPoints * 0.6);
  return 0;
}

function scoreOfflineCollect(
  supplyCan: boolean | null | undefined,
  customerNeeds: boolean | null | undefined,
): number {
  const supply = Boolean(supplyCan);
  const needs = Boolean(customerNeeds);
  if (needs && supply) return MATCH_WEIGHTS.offlineAlignBothYes;
  if (!needs && !supply) return MATCH_WEIGHTS.offlineAlignBothNo;
  if (needs && !supply) return MATCH_WEIGHTS.offlineMismatchDemote;
  // Customer does not need; supply can — neutral-ish
  return 0;
}

/**
 * Score one supply against one customer.
 * `supply.offlineCollect` = 可代收; `customer.offlineCollect` = 需要代收.
 */
export function scoreSupplyCustomerMatch(
  supply: MatchScoreSide,
  customer: MatchScoreSide,
): MatchScoreResult {
  const packageTag =
    supply.packageTag &&
    customer.packageTag &&
    supply.packageTag === customer.packageTag
      ? MATCH_WEIGHTS.packageTag
      : 0;

  const locRatio = overlapRatio(
    setFromList(supply.tradeLocations),
    setFromList(customer.tradeLocations),
  );
  const locations = Math.round(MATCH_WEIGHTS.locationsMax * locRatio);

  const brand = textMatchScore(
    supply.brand,
    customer.brand,
    MATCH_WEIGHTS.brand,
  );
  const model = textMatchScore(
    supply.model,
    customer.model,
    MATCH_WEIGHTS.model,
  );
  const memory = textMatchScore(
    supply.nicLabel,
    customer.nicLabel,
    MATCH_WEIGHTS.memory,
  );

  const payRatio = overlapRatio(
    setFromList(supply.paymentMethods),
    setFromList(customer.paymentMethods),
  );
  const payment = Math.round(MATCH_WEIGHTS.paymentMax * payRatio);

  const curRatio = overlapRatio(
    currenciesFromSide(supply),
    currenciesFromSide(customer),
  );
  const currency = Math.round(MATCH_WEIGHTS.currency * curRatio);

  const offlineCollect = scoreOfflineCollect(
    supply.offlineCollect,
    customer.offlineCollect,
  );

  const breakdown: MatchScoreBreakdown = {
    packageTag,
    locations,
    brand,
    model,
    memory,
    payment,
    currency,
    offlineCollect,
  };

  const score = Object.values(breakdown).reduce((sum, n) => sum + n, 0);

  return {
    score,
    breakdown,
    scorerVersion: MATCH_SCORER_VERSION,
  };
}

/** Stable sort: higher score first; tie-break by id asc. */
export function rankMatchHits<T extends { score: number; id: string }>(
  hits: T[],
  topN: number = DEFAULT_MATCH_TOP_N,
): T[] {
  return [...hits]
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return a.id.localeCompare(b.id);
    })
    .slice(0, Math.max(0, topN));
}
