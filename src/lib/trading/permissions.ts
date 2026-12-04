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

export function isOwner(
  ctx: Pick<TradingContext, "userId">,
  ownerUserId: string,
): boolean {
  return ctx.userId === ownerUserId;
}

/** Owner or SYS_ADMIN see full resource; others get non-PII projection. */
export function canViewFullRecord(
  ctx: Pick<TradingContext, "userId" | "role" | "isSysAdmin">,
  ownerUserId: string,
): boolean {
  return isSysAdmin(ctx) || isOwner(ctx, ownerUserId);
}

export function canManageAdminSettings(
  ctx: Pick<TradingContext, "role" | "isSysAdmin">,
): boolean {
  return isSysAdmin(ctx);
}

/** Client supply reports: Owner of that supply or Admin (R6). */
export function canCreateClientSupplyReport(
  ctx: Pick<TradingContext, "userId" | "role" | "isSysAdmin">,
  supplyOwnerUserId: string,
): boolean {
  return canViewFullRecord(ctx, supplyOwnerUserId);
}

/** Deal desk / verify: Owner of the supply (or Admin for audit/support). */
export function canOperateContractSlot(
  ctx: Pick<TradingContext, "userId" | "role" | "isSysAdmin">,
  supplyOwnerUserId: string,
): boolean {
  return canViewFullRecord(ctx, supplyOwnerUserId);
}

/**
 * Slot isolation: body.supplyOfferId must match slot.supplyOfferId.
 * Rejects cross-offer slotIds (R6 / §8.3).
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

export function assertCanAccessAdmin(ctx: TradingContext): void {
  if (!canManageAdminSettings(ctx)) {
    throw new PermissionError("FORBIDDEN", "System settings require SYS_ADMIN");
  }
}

export function assertCanCreateClientReport(
  ctx: TradingContext,
  supplyOwnerUserId: string,
): void {
  if (!canCreateClientSupplyReport(ctx, supplyOwnerUserId)) {
    throw new PermissionError(
      "FORBIDDEN",
      "Client supply report is limited to the offer owner and SYS_ADMIN",
    );
  }
}

export function assertCanOperateSlot(
  ctx: TradingContext,
  supplyOwnerUserId: string,
): void {
  if (!canOperateContractSlot(ctx, supplyOwnerUserId)) {
    throw new PermissionError(
      "FORBIDDEN",
      "Contract slot operations require offer ownership or SYS_ADMIN",
    );
  }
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
