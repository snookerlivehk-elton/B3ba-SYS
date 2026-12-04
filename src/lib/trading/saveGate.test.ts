import { describe, expect, it } from "vitest";
import {
  evaluateSaveGate,
  incompleteCreatorReminder,
  INCOMPLETE_BADGE_LABEL,
} from "./saveGate";

describe("evaluateSaveGate §5.2b", () => {
  it("blocks when G1–G3 all fail", () => {
    const result = evaluateSaveGate({});
    expect(result.canSave).toBe(false);
    expect(result.hardFailures).toEqual(["G1", "G2", "G3"]);
    expect(result.hardMessages.length).toBe(3);
  });

  it("passes hard gate with goodsForm + brand + quantityAvailable", () => {
    const result = evaluateSaveGate({
      goodsForm: "整机",
      brand: "NVIDIA",
      quantityAvailable: 4,
      title: "H100 现货",
      originRegion: "华南",
      deliveryRegion: "香港",
      goodsCondition: "全新",
      packages: [{ moq: 1, unitPriceAmount: 100000, currency: "CNY" }],
    });
    expect(result.canSave).toBe(true);
    expect(result.hardFailures).toEqual([]);
    expect(result.isIncomplete).toBe(false);
    expect(result.missingFields).toEqual([]);
  });

  it("accepts G2 via model and G3 via package moq", () => {
    const result = evaluateSaveGate({
      goodsForm: "板卡",
      model: "H100-80G",
      packages: [{ moq: 2 }],
    });
    expect(result.canSave).toBe(true);
    expect(result.hardFailures).toEqual([]);
    expect(result.isIncomplete).toBe(true);
    expect(result.missingFields).toContain("title");
    expect(result.missingFields).toContain("unitPrice");
  });

  it("marks soft incompleteness while still allowing save", () => {
    const result = evaluateSaveGate({
      goodsForm: "整机",
      brand: "Dell",
      model: "R760",
      quantityAvailable: 1,
    });
    expect(result.canSave).toBe(true);
    expect(result.isIncomplete).toBe(true);
    expect(result.missingFields).toEqual(
      expect.arrayContaining(["title", "origin", "delivery", "goodsCondition", "packages"]),
    );
  });

  it("exports incomplete badge + creator reminder copy", () => {
    expect(INCOMPLETE_BADGE_LABEL).toBe("资料不完整");
    expect(incompleteCreatorReminder("业务用户 A")).toBe(
      "请提醒发起人 业务用户 A 补齐资料",
    );
  });
});
