import { describe, expect, it } from "vitest";
import { evaluateCustomerSaveGate } from "./customerSaveGate";

describe("evaluateCustomerSaveGate (no exact §5.2b)", () => {
  it("hard-blocks empty title (C1)", () => {
    const result = evaluateCustomerSaveGate({
      title: "  ",
      companyName: "Acme",
      contactName: "Lee",
      quantityMin: 2,
      targetPrice: 1000,
    });
    expect(result.canSave).toBe(false);
    expect(result.hardFailures).toEqual(["C1"]);
    expect(result.hardMessages[0]).toContain("标题");
  });

  it("allows save when title present even if soft fields missing", () => {
    const result = evaluateCustomerSaveGate({
      title: "采购询价",
    });
    expect(result.canSave).toBe(true);
    expect(result.isIncomplete).toBe(true);
    expect(result.missingFields).toEqual([
      "companyName",
      "contact",
      "quantity",
      "targetPrice",
    ]);
  });

  it("marks complete when company, contact, qty, and price present", () => {
    const result = evaluateCustomerSaveGate({
      title: "实客需求",
      companyName: "星河科技",
      contactPhone: "+852-12345678",
      quantityMax: 4,
      targetPrice: 160000,
    });
    expect(result.canSave).toBe(true);
    expect(result.isIncomplete).toBe(false);
    expect(result.missingFields).toEqual([]);
  });

  it("treats any contact channel as enough for contact soft check", () => {
    const byEmail = evaluateCustomerSaveGate({
      title: "A",
      companyName: "Co",
      contactEmail: "a@b.com",
      quantityMin: 1,
      targetPrice: 1,
    });
    expect(byEmail.missingFields).not.toContain("contact");
    expect(byEmail.isIncomplete).toBe(false);
  });
});
