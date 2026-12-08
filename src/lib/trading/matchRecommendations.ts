import type { CustomerLead, PackageTag, SupplyOffer } from "@prisma/client";
import { prisma } from "@/lib/db";
import {
  customerListStatusWhere,
  supplyListStatusWhere,
} from "@/lib/trading/activeStatusFilter";
import {
  customerDisplayLabel,
  supplyDisplayLabel,
} from "@/lib/trading/dealLabels";
import {
  CUSTOMER_STATUS_LABELS,
  SUPPLY_STATUS_LABELS,
} from "@/lib/trading/statusLabels";
import {
  DEFAULT_MATCH_TOP_N,
  rankMatchHits,
  scoreSupplyCustomerMatch,
  type MatchScoreBreakdown,
} from "@/lib/trading/matchScore";

export type MatchRecommendationItem = {
  id: string;
  label: string;
  statusLabel: string;
  score: number;
  breakdown: MatchScoreBreakdown;
  /** Quick-create Deal deep link with both sides prefilled. */
  createDealHref: string;
  detailHref: string;
};

const SUPPLY_MATCH_SELECT = {
  id: true,
  title: true,
  status: true,
  packageTag: true,
  tradeLocations: true,
  brand: true,
  model: true,
  nicLabel: true,
  paymentMethods: true,
  currencies: true,
  offlineCollect: true,
} as const;

const CUSTOMER_MATCH_SELECT = {
  id: true,
  title: true,
  companyName: true,
  status: true,
  packageTag: true,
  tradeLocations: true,
  brand: true,
  model: true,
  nicLabel: true,
  paymentMethods: true,
  currencies: true,
  needsOfflineCollect: true,
} as const;

type SupplyMatchRow = Pick<
  SupplyOffer,
  | "id"
  | "title"
  | "status"
  | "packageTag"
  | "tradeLocations"
  | "brand"
  | "model"
  | "nicLabel"
  | "paymentMethods"
  | "currencies"
  | "offlineCollect"
>;

type CustomerMatchRow = Pick<
  CustomerLead,
  | "id"
  | "title"
  | "companyName"
  | "status"
  | "packageTag"
  | "tradeLocations"
  | "brand"
  | "model"
  | "nicLabel"
  | "paymentMethods"
  | "currencies"
  | "needsOfflineCollect"
>;

function supplySide(row: SupplyMatchRow) {
  return {
    packageTag: row.packageTag as PackageTag | null,
    tradeLocations: row.tradeLocations,
    brand: row.brand,
    model: row.model,
    nicLabel: row.nicLabel,
    paymentMethods: row.paymentMethods,
    currencies: row.currencies,
    offlineCollect: row.offlineCollect,
  };
}

function customerSide(row: CustomerMatchRow) {
  return {
    packageTag: row.packageTag as PackageTag | null,
    tradeLocations: row.tradeLocations,
    brand: row.brand,
    model: row.model,
    nicLabel: row.nicLabel,
    paymentMethods: row.paymentMethods,
    currencies: row.currencies,
    offlineCollect: row.needsOfflineCollect,
  };
}

/** Active CONTINUE Deal counterparts for a supply → customer ids. */
export async function activeDealCustomerIdsForSupply(
  supplyOfferId: string,
): Promise<Set<string>> {
  const rows = await prisma.dealParticipant.findMany({
    where: {
      deal: { supplyOfferId, status: "CONTINUE" },
    },
    select: { customerLeadId: true },
  });
  return new Set(rows.map((r) => r.customerLeadId));
}

/** Active CONTINUE Deal counterparts for a customer → supply ids. */
export async function activeDealSupplyIdsForCustomer(
  customerLeadId: string,
): Promise<Set<string>> {
  const rows = await prisma.dealParticipant.findMany({
    where: {
      customerLeadId,
      deal: { status: "CONTINUE" },
    },
    select: { deal: { select: { supplyOfferId: true } } },
  });
  return new Set(rows.map((r) => r.deal.supplyOfferId));
}

/** Recommend customers for a supply detail page. */
export async function recommendCustomersForSupply(args: {
  supply: SupplyMatchRow;
  topN?: number;
  /**
   * Default true: same as list — skip 封存 (ARCHIVED).
   * Pass false only for explicit「含封存／已售」matching.
   */
  skipArchived?: boolean;
}): Promise<MatchRecommendationItem[]> {
  const topN = args.topN ?? DEFAULT_MATCH_TOP_N;
  const skipArchived = args.skipArchived ?? true;
  const excludeIds = await activeDealCustomerIdsForSupply(args.supply.id);
  const statusWhere = customerListStatusWhere(!skipArchived);

  const candidates = await prisma.customerLead.findMany({
    where: {
      ...statusWhere,
      ...(excludeIds.size > 0 ? { id: { notIn: [...excludeIds] } } : {}),
    },
    select: CUSTOMER_MATCH_SELECT,
    take: 500,
    orderBy: { updatedAt: "desc" },
  });

  const scored = candidates.map((c) => {
    const result = scoreSupplyCustomerMatch(
      supplySide(args.supply),
      customerSide(c),
    );
    return {
      id: c.id,
      label: customerDisplayLabel(c),
      statusLabel: CUSTOMER_STATUS_LABELS[c.status],
      score: result.score,
      breakdown: result.breakdown,
      createDealHref: `/deals/new?supplyId=${args.supply.id}&customerId=${c.id}`,
      detailHref: `/customers/${c.id}`,
    };
  });

  return rankMatchHits(scored, topN);
}

/** Recommend supplies for a customer detail page. */
export async function recommendSuppliesForCustomer(args: {
  customer: CustomerMatchRow;
  topN?: number;
  /**
   * Default true: same as list — skip 已售 (SOLD) + 封存 (CLOSED).
   * Pass false only for explicit「含封存／已售」matching.
   */
  skipSoldOrClosed?: boolean;
}): Promise<MatchRecommendationItem[]> {
  const topN = args.topN ?? DEFAULT_MATCH_TOP_N;
  const skipSoldOrClosed = args.skipSoldOrClosed ?? true;
  const excludeIds = await activeDealSupplyIdsForCustomer(args.customer.id);
  const statusWhere = supplyListStatusWhere(!skipSoldOrClosed);

  const candidates = await prisma.supplyOffer.findMany({
    where: {
      ...statusWhere,
      ...(excludeIds.size > 0 ? { id: { notIn: [...excludeIds] } } : {}),
    },
    select: SUPPLY_MATCH_SELECT,
    take: 500,
    orderBy: { updatedAt: "desc" },
  });

  const scored = candidates.map((s) => {
    const result = scoreSupplyCustomerMatch(
      supplySide(s),
      customerSide(args.customer),
    );
    return {
      id: s.id,
      label: supplyDisplayLabel(s),
      statusLabel: SUPPLY_STATUS_LABELS[s.status],
      score: result.score,
      breakdown: result.breakdown,
      createDealHref: `/deals/new?supplyId=${s.id}&customerId=${args.customer.id}`,
      detailHref: `/supplies/${s.id}`,
    };
  });

  return rankMatchHits(scored, topN);
}
