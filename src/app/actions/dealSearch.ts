"use server";

import { requireTradingContext } from "@/lib/auth/require";
import {
  searchCustomerLeadsForDeal,
  searchSupplyOffersForDeal,
  type DealSearchOption,
} from "@/lib/trading/dealSearch";

export async function searchDealCustomersAction(
  query: string,
): Promise<DealSearchOption[]> {
  await requireTradingContext();
  return searchCustomerLeadsForDeal(query);
}

export async function searchDealSuppliesAction(
  query: string,
): Promise<DealSearchOption[]> {
  await requireTradingContext();
  return searchSupplyOffersForDeal(query);
}
