import { describe, expect, it } from "vitest";
import type { TradingContext } from "@/lib/auth/types";
import {
  PermissionError,
  assertCanAccessSettings,
  assertCanEdit,
  assertSlotBelongsToSupply,
  canEditRecords,
  canManageSettings,
  canViewRecords,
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
    canEdit: partial.canEdit ?? true,
    tradingActive: true,
    ...partial,
  };
}

describe("permissions (2026-12-05 public + canEdit)", () => {
  const admin = ctx({ userId: "admin", role: "SYS_ADMIN", canEdit: true });
  const editor = ctx({ userId: "editor", role: "USER", canEdit: true });
  const reader = ctx({ userId: "reader", role: "USER", canEdit: false });

  it("lets every authenticated member view records", () => {
    expect(canViewRecords(editor)).toBe(true);
    expect(canViewRecords(reader)).toBe(true);
    expect(canViewRecords(admin)).toBe(true);
  });

  it("gates edits on canEdit; SYS_ADMIN may edit", () => {
    expect(canEditRecords(editor)).toBe(true);
    expect(canEditRecords(reader)).toBe(false);
    expect(canEditRecords(admin)).toBe(true);
    expect(() => assertCanEdit(reader)).toThrow(/Edit permission/);
    expect(() => assertCanEdit(editor)).not.toThrow();
  });

  it("restricts settings to SYS_ADMIN; USER cannot change system settings", () => {
    expect(canManageSettings(admin)).toBe(true);
    expect(canManageSettings(editor)).toBe(false);
    expect(canManageSettings(reader)).toBe(false);
    expect(() => assertCanAccessSettings(editor)).toThrow(PermissionError);
    expect(() => assertCanAccessSettings(reader)).toThrow(/SYS_ADMIN/);
    expect(() => assertCanAccessSettings(admin)).not.toThrow();
  });

  it("keeps canEdit gate independent of system-settings access", () => {
    // USER with canEdit still cannot manage SYS_ADMIN settings categories
    expect(canEditRecords(editor)).toBe(true);
    expect(canManageSettings(editor)).toBe(false);
    // USER without canEdit cannot edit records or system settings
    expect(canEditRecords(reader)).toBe(false);
    expect(canManageSettings(reader)).toBe(false);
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

  it("enforces contract action isolation and canEdit", () => {
    expect(() =>
      assertContractActionIsolation({
        ctx: editor,
        supply: { id: "supply-a", createdByUserId: "other" },
        slot: { id: "slot-1", supplyOfferId: "supply-b" },
        bodySupplyOfferId: "supply-a",
        bodySlotId: "slot-1",
      }),
    ).toThrow(PermissionError);

    expect(() =>
      assertContractActionIsolation({
        ctx: reader,
        supply: { id: "supply-a", createdByUserId: "other" },
        slot: { id: "slot-1", supplyOfferId: "supply-a" },
        bodySupplyOfferId: "supply-a",
        bodySlotId: "slot-1",
      }),
    ).toThrow(/Edit permission/);
  });

  it("accepts matching supply+slot for an editor", () => {
    expect(() =>
      assertContractActionIsolation({
        ctx: editor,
        supply: { id: "supply-a", createdByUserId: "anyone" },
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
