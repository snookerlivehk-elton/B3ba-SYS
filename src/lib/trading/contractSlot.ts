import {
  PermissionError,
  assertCanEdit,
  assertSlotBelongsToSupply,
} from "./permissions";
import type { TradingContext } from "@/lib/auth/types";

export type SlotRef = {
  id: string;
  supplyOfferId: string;
};

export type SupplyCreatorRef = {
  id: string;
  createdByUserId: string;
};

/**
 * Guard for deal / verify actions: canEdit + slot isolation by supplyOfferId.
 */
export function assertContractActionIsolation(args: {
  ctx: TradingContext;
  supply: SupplyCreatorRef;
  slot: SlotRef;
  bodySupplyOfferId: string;
  bodySlotId: string;
}): void {
  assertCanEdit(args.ctx);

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
