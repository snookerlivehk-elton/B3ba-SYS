import { describe, expect, it } from "vitest";
import {
  ACTIVE_CUSTOMER_STATUSES,
  ACTIVE_SUPPLY_STATUSES,
  customerListStatusWhere,
  includeArchivedSoldHref,
  isActiveCustomerStatus,
  isActiveSupplyStatus,
  parseIncludeArchivedSold,
  supplyListStatusWhere,
} from "./activeStatusFilter";

describe("parseIncludeArchivedSold", () => {
  it("defaults off", () => {
    expect(parseIncludeArchivedSold(undefined)).toBe(false);
    expect(parseIncludeArchivedSold(null)).toBe(false);
    expect(parseIncludeArchivedSold("")).toBe(false);
    expect(parseIncludeArchivedSold("0")).toBe(false);
    expect(parseIncludeArchivedSold("false")).toBe(false);
  });

  it("accepts common truthy tokens", () => {
    expect(parseIncludeArchivedSold("1")).toBe(true);
    expect(parseIncludeArchivedSold("true")).toBe(true);
    expect(parseIncludeArchivedSold("YES")).toBe(true);
    expect(parseIncludeArchivedSold("on")).toBe(true);
    expect(parseIncludeArchivedSold(["1"])).toBe(true);
  });
});

describe("active status sets", () => {
  it("supply active = 在售／热门 only", () => {
    expect([...ACTIVE_SUPPLY_STATUSES]).toEqual(["CURRENT", "HOT"]);
    expect(isActiveSupplyStatus("CURRENT")).toBe(true);
    expect(isActiveSupplyStatus("HOT")).toBe(true);
    expect(isActiveSupplyStatus("SOLD")).toBe(false);
    expect(isActiveSupplyStatus("CLOSED")).toBe(false);
  });

  it("customer active = 实客／一般 only", () => {
    expect([...ACTIVE_CUSTOMER_STATUSES]).toEqual(["REAL", "GENERAL"]);
    expect(isActiveCustomerStatus("REAL")).toBe(true);
    expect(isActiveCustomerStatus("GENERAL")).toBe(true);
    expect(isActiveCustomerStatus("ARCHIVED")).toBe(false);
  });
});

describe("list status where", () => {
  it("filters supply by default; opens when include on", () => {
    expect(supplyListStatusWhere(false)).toEqual({
      status: { in: ["CURRENT", "HOT"] },
    });
    expect(supplyListStatusWhere(true)).toEqual({});
  });

  it("filters customer by default; opens when include on", () => {
    expect(customerListStatusWhere(false)).toEqual({
      status: { in: ["REAL", "GENERAL"] },
    });
    expect(customerListStatusWhere(true)).toEqual({});
  });
});

describe("includeArchivedSoldHref", () => {
  it("omits param when off; adds when on", () => {
    expect(includeArchivedSoldHref("/supplies", false)).toBe("/supplies");
    expect(includeArchivedSoldHref("/customers", true)).toBe(
      "/customers?includeArchivedSold=1",
    );
  });
});
