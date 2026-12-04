import type { AppRole } from "@prisma/client";
import type { TradingContext } from "@/lib/auth/types";

export class PermissionError extends Error {
  readonly code: "UNAUTHORIZED" | "FORBIDDEN" | "NOT_FOUND";

  constructor(code: "UNAUTHORIZED" | "FORBIDDEN" | "NOT_FOUND", message: string) {
    super(message);
    this.name = "PermissionError";
    this.code = code;
  }
}

export function isSysAdmin(ctx: Pick<TradingContext, "role" | "isSysAdmin">): boolean {
  return ctx.isSysAdmin || ctx.role === "SYS_ADMIN";
}

/**
 * 2026-12-05: all authenticated members may view all supplies/customers/parties.
 * R5 non-PII / company-name full-mask is no longer the MVP default.
 */
export function canViewRecords(
  ctx: Pick<TradingContext, "userId" | "tradingActive">,
): boolean {
  return Boolean(ctx.userId);
}

/** Edit supplies/customers/parties when canEdit (SYS_ADMIN also may edit). */
export function canEditRecords(
  ctx: Pick<TradingContext, "canEdit" | "role" | "isSysAdmin">,
): boolean {
  return ctx.canEdit === true || isSysAdmin(ctx);
}

export function canManageSettings(
  ctx: Pick<TradingContext, "role" | "isSysAdmin">,
): boolean {
  return isSysAdmin(ctx);
}

/** @deprecated alias — Settings only for SYS_ADMIN */
export function canManageAdminSettings(
  ctx: Pick<TradingContext, "role" | "isSysAdmin">,
): boolean {
  return canManageSettings(ctx);
}

/**
 * Slot isolation: body.supplyOfferId must match slot.supplyOfferId.
 * Kept for later ContractSlot work.
 */
export function assertSlotBelongsToSupply(args: {
  slotSupplyOfferId: string;
  bodySupplyOfferId: string;
  slotId: string;
}): void {
  if (args.slotSupplyOfferId !== args.bodySupplyOfferId) {
    throw new PermissionError(
      "FORBIDDEN",
      `Contract slot ${args.slotId} does not belong to supply ${args.bodySupplyOfferId}`,
    );
  }
}

export function assertCanAccessSettings(ctx: TradingContext): void {
  if (!canManageSettings(ctx)) {
    throw new PermissionError("FORBIDDEN", "System settings require SYS_ADMIN");
  }
}

/** @deprecated use assertCanAccessSettings */
export function assertCanAccessAdmin(ctx: TradingContext): void {
  assertCanAccessSettings(ctx);
}

export function assertCanEdit(ctx: TradingContext): void {
  if (!canEditRecords(ctx)) {
    throw new PermissionError("FORBIDDEN", "Edit permission is disabled for this user");
  }
}

export function assertCanOperateSlot(ctx: TradingContext): void {
  assertCanEdit(ctx);
}

export function requireTradingContextFrom(
  ctx: TradingContext | null | undefined,
): TradingContext {
  if (!ctx || !ctx.userId || !ctx.tradingActive) {
    throw new PermissionError("UNAUTHORIZED", "Login required");
  }
  if (ctx.role !== "SYS_ADMIN" && ctx.role !== "USER") {
    throw new PermissionError("FORBIDDEN", "Invalid role");
  }
  return ctx;
}

export function roleLabel(role: AppRole): string {
  return role === "SYS_ADMIN" ? "系统管理员" : "使用者";
}
