import { describe, expect, it } from "vitest";
import type { TradingContext } from "@/lib/auth/types";
import {
  PermissionError,
  assertCanAccessAdmin,
  assertCanCreateClientReport,
  assertSlotBelongsToSupply,
  canCreateClientSupplyReport,
  canManageAdminSettings,
  canViewFullRecord,
  requireTradingContextFrom,
} from "./permissions";
import { assertContractActionIsolation } from "./contractSlot";

function ctx(
  partial: Partial<TradingContext> & Pick<TradingContext, "userId" | "role">,
): TradingContext {
  return {
    email: `${partial.userId}@demo`,
    name: null,
    isSysAdmin: partial.role === "SYS_ADMIN",
    tradingActive: true,
    ...partial,
  };
}

describe("permissions", () => {
  const admin = ctx({ userId: "admin", role: "SYS_ADMIN" });
  const owner = ctx({ userId: "owner", role: "USER" });
  const other = ctx({ userId: "other", role: "USER" });

  it("lets owner and admin view full records; other users cannot", () => {
    expect(canViewFullRecord(owner, "owner")).toBe(true);
    expect(canViewFullRecord(admin, "owner")).toBe(true);
    expect(canViewFullRecord(other, "owner")).toBe(false);
  });

  it("restricts admin settings to SYS_ADMIN", () => {
    expect(canManageAdminSettings(admin)).toBe(true);
    expect(canManageAdminSettings(owner)).toBe(false);
    expect(() => assertCanAccessAdmin(owner)).toThrow(PermissionError);
  });

  it("allows client supply report only for owner or admin (R6)", () => {
    expect(canCreateClientSupplyReport(owner, "owner")).toBe(true);
    expect(canCreateClientSupplyReport(admin, "owner")).toBe(true);
    expect(canCreateClientSupplyReport(other, "owner")).toBe(false);
    expect(() => assertCanCreateClientReport(other, "owner")).toThrow(
      /Client supply report/,
    );
  });

  it("rejects cross-supply slot ids", () => {
    expect(() =>
      assertSlotBelongsToSupply({
        slotSupplyOfferId: "supply-a",
        bodySupplyOfferId: "supply-b",
        slotId: "slot-1",
      }),
    ).toThrow(/does not belong/);
  });

  it("enforces contract action isolation across supplies", () => {
    expect(() =>
      assertContractActionIsolation({
        ctx: owner,
        supply: { id: "supply-a", ownerUserId: "owner" },
        slot: { id: "slot-1", supplyOfferId: "supply-b" },
        bodySupplyOfferId: "supply-a",
        bodySlotId: "slot-1",
      }),
    ).toThrow(PermissionError);

    expect(() =>
      assertContractActionIsolation({
        ctx: other,
        supply: { id: "supply-a", ownerUserId: "owner" },
        slot: { id: "slot-1", supplyOfferId: "supply-a" },
        bodySupplyOfferId: "supply-a",
        bodySlotId: "slot-1",
      }),
    ).toThrow(/ownership/);
  });

  it("accepts matching supply+slot for the owner", () => {
    expect(() =>
      assertContractActionIsolation({
        ctx: owner,
        supply: { id: "supply-a", ownerUserId: "owner" },
        slot: { id: "slot-1", supplyOfferId: "supply-a" },
        bodySupplyOfferId: "supply-a",
        bodySlotId: "slot-1",
      }),
    ).not.toThrow();
  });

  it("requireTradingContextFrom rejects missing session", () => {
    expect(() => requireTradingContextFrom(null)).toThrow(/Login required/);
  });
});
