import { describe, expect, it } from "vitest";
import type { TradingContext } from "@/lib/auth/types";
import {
  projectLeadForViewer,
  projectOfferForViewer,
  projectPartyForViewer,
  templateNoteChangeTitle,
} from "./visibility";
import { buildTemplateNoteChange } from "./updateLog";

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

const lead = {
  id: "lead-1",
  createdByUserId: "creator",
  partyId: "party-1",
  status: "REAL",
  title: "求购 B300",
  companyName: "星河科技有限公司",
  contactPhone: "+86-13800000000",
  contactEmail: "zhang@example.com",
  templateNote: "模版备注正文",
  currencies: ["CNY"],
};

const offer = {
  id: "offer-1",
  createdByUserId: "creator",
  partyId: "party-1",
  status: "HOT",
  title: "技嘉 B300 现货",
  supplierName: "诚渊供应链",
  companyName: "诚渊",
  contactPhone: "+852-90000000",
  templateNote: "货源模版备注",
  isIncomplete: true,
};

const party = {
  id: "party-1",
  role: null as string | null,
  name: "诚渊供应链",
  contactPhone: "+852-90000000",
  createdByUserId: "creator",
};

describe("visibility (2026-12-05 public default)", () => {
  const other = ctx({ userId: "other", role: "USER", canEdit: true });
  const reader = ctx({ userId: "reader", role: "USER", canEdit: false });

  it("returns full company/supplier names to other members (no R5 mask)", () => {
    const projectedLead = projectLeadForViewer(lead, other);
    expect(projectedLead.companyName).toBe("星河科技有限公司");
    expect(projectedLead.contactPhone).toBe("+86-13800000000");
    expect(projectedLead.templateNote).toBe("模版备注正文");

    const projectedOffer = projectOfferForViewer(offer, other);
    expect(projectedOffer.supplierName).toBe("诚渊供应链");
    expect(projectedOffer.contactPhone).toBe("+852-90000000");
  });

  it("returns full party records to read-only members", () => {
    const projected = projectPartyForViewer(party, reader);
    expect(projected.name).toBe("诚渊供应链");
    expect(projected.contactPhone).toBe("+852-90000000");
  });

  it("formats template-note change titles as before → after, not a timeline NOTE", () => {
    expect(templateNoteChangeTitle("旧", "新")).toBe("模版备注 : 旧 -> 新");
    const built = buildTemplateNoteChange({
      actorDisplayName: "业务用户 A",
      from: "旧",
      to: "新",
    });
    expect(built.eventType).toBe("TEMPLATE_NOTE_CHANGE");
    expect(built.title).toBe("模版备注 : 旧 -> 新");
    expect(built.diff).toEqual({
      field: "templateNote",
      from: "旧",
      to: "新",
      changedBy: "业务用户 A",
    });
  });
});
