import {
  PermissionError,
  assertCanOperateSlot,
  assertSlotBelongsToSupply,
} from "./permissions";
import type { TradingContext } from "@/lib/auth/types";

export type SlotRef = {
  id: string;
  supplyOfferId: string;
};

export type SupplyOwnerRef = {
  id: string;
  ownerUserId: string;
};

/**
 * Guard for deal / verify actions: ownership + slot isolation by supplyOfferId.
 */
export function assertContractActionIsolation(args: {
  ctx: TradingContext;
  supply: SupplyOwnerRef;
  slot: SlotRef;
  bodySupplyOfferId: string;
  bodySlotId: string;
}): void {
  assertCanOperateSlot(args.ctx, args.supply.ownerUserId);

  if (args.slot.id !== args.bodySlotId) {
    throw new PermissionError("FORBIDDEN", "slotId mismatch");
  }

  if (args.supply.id !== args.bodySupplyOfferId) {
    throw new PermissionError("FORBIDDEN", "supplyOfferId mismatch");
  }

  assertSlotBelongsToSupply({
    slotSupplyOfferId: args.slot.supplyOfferId,
    bodySupplyOfferId: args.bodySupplyOfferId,
    slotId: args.slot.id,
  });
}
