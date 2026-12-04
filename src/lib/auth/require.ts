import { redirect } from "next/navigation";
import { getTradingContext } from "./session";
import type { TradingContext } from "./types";
import { canManageAdminSettings } from "@/lib/trading/permissions";

export async function requireTradingContext(): Promise<TradingContext> {
  const ctx = await getTradingContext();
  if (!ctx) redirect("/login");
  return ctx;
}

export async function requireAdminContext(): Promise<TradingContext> {
  const ctx = await requireTradingContext();
  if (!canManageAdminSettings(ctx)) redirect("/");
  return ctx;
}
