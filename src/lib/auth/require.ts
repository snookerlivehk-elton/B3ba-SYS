import { redirect } from "next/navigation";
import { getTradingContext } from "./session";
import type { TradingContext } from "./types";
import { canManageSettings } from "@/lib/trading/permissions";

export async function requireTradingContext(): Promise<TradingContext> {
  const ctx = await getTradingContext();
  if (!ctx) redirect("/login");
  return ctx;
}

export async function requireSettingsContext(): Promise<TradingContext> {
  const ctx = await requireTradingContext();
  if (!canManageSettings(ctx)) redirect("/");
  return ctx;
}

/** @deprecated use requireSettingsContext */
export async function requireAdminContext(): Promise<TradingContext> {
  return requireSettingsContext();
}
