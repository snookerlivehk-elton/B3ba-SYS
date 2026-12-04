import { describe, expect, it } from "vitest";
import type { TradingContext } from "@/lib/auth/types";
import {
  COMPANY_NAME_MASK,
  containsForbiddenPii,
  projectLeadForViewer,
  projectOfferForViewer,
} from "./visibility";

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

const lead = {
  id: "lead-1",
  ownerUserId: "owner",
  status: "ACTIVE",
  title: "求购 B300",
  companyName: "星河科技有限公司",
  contactName: "张三",
  contactPhone: "+86-13800000000",
  contactEmail: "zhang@secret.example",
  quantityMin: 2,
  quantityMax: 8,
  targetPrice: 240000,
  currency: "CNY",
  note: "内部备注勿外泄",
  tradeTermCodes: ["LC"],
  specValues: { brand: "Dell", model: "B300" },
  owner: { id: "owner", name: "业务用户 A", email: "user-a@demo" },
};

const offer = {
  id: "offer-1",
  ownerUserId: "owner",
  status: "ACTIVE",
  title: "技嘉 B300 现货",
  listingCode: "1/12-HF01-B300",
  channelName: "诚渊渠道",
  goodsForm: "整机",
  brand: "技嘉",
  model: "B300",
  quantityAvailable: 4,
  currency: "CNY",
  supplierName: "诚渊供应链",
  contactName: "李四",
  contactPhone: "+852-90000000",
  contactEmail: "li@secret.example",
  note: "货主内部备注",
  isIncomplete: true,
  missingFields: ["verificationModes"],
  tradeTermCodes: ["TT"],
  packages: [
    {
      id: "pkg-1",
      label: "4-6週",
      currency: "CNY",
      unitPriceAmount: 2700000,
      paymentMethod: "预付",
      notes: "套餐内部说明",
      sortOrder: 0,
    },
  ],
  owner: { id: "owner", name: "业务用户 A", email: "user-a@demo" },
};

describe("visibility projection", () => {
  const owner = ctx({ userId: "owner", role: "USER" });
  const other = ctx({ userId: "other", role: "USER" });
  const admin = ctx({ userId: "admin", role: "SYS_ADMIN" });

  it("returns full lead for owner including PII", () => {
    const projected = projectLeadForViewer(lead, owner);
    expect(projected.companyName).toBe("星河科技有限公司");
    expect(projected.contactPhone).toBe("+86-13800000000");
    expect(projected.note).toBe("内部备注勿外泄");
    expect(projected.companyNameMasked).toBe(false);
  });

  it("masks company name and strips PII for other users", () => {
    const projected = projectLeadForViewer(lead, other);
    expect(projected.companyName).toBe(COMPANY_NAME_MASK);
    expect(projected.companyNameMasked).toBe(true);
    expect(projected.contactPhone).toBeUndefined();
    expect(projected.contactEmail).toBeUndefined();
    expect(projected.contactName).toBeUndefined();
    expect(projected.note).toBeUndefined();
    expect(projected.title).toBe("求购 B300");
    expect(projected.currency).toBe("CNY");
    expect(projected.ownerDisplayName).toBe("业务用户 A");
    expect(containsForbiddenPii(projected)).toBe(false);
  });

  it("masks supplier/channel for other users on offers", () => {
    const projected = projectOfferForViewer(offer, other);
    expect(projected.supplierName).toBe(COMPANY_NAME_MASK);
    expect(projected.channelName).toBe(COMPANY_NAME_MASK);
    expect(projected.contactPhone).toBeUndefined();
    expect(projected.contactEmail).toBeUndefined();
    expect(projected.note).toBeUndefined();
    expect(projected.isIncomplete).toBe(true);
    expect(projected.brand).toBe("技嘉");
    const pkgs = projected.packages as Array<Record<string, unknown>>;
    expect(pkgs[0]?.unitPriceAmount).toBe(2700000);
    expect(pkgs[0]?.notes).toBeUndefined();
    expect(containsForbiddenPii(projected)).toBe(false);
  });

  it("reveals supplier names to admin", () => {
    const projected = projectOfferForViewer(offer, admin);
    expect(projected.supplierName).toBe("诚渊供应链");
    expect(projected.contactPhone).toBe("+852-90000000");
  });

  it("never leaves unmasked company names when companyNameMasked is true", () => {
    const projected = projectLeadForViewer(lead, other);
    expect(projected.companyName).not.toContain("星河");
    expect(projected.companyName).toBe(COMPANY_NAME_MASK);
  });
});
