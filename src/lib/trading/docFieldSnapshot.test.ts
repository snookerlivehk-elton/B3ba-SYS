import { describe, expect, it } from "vitest";
import {
  formatCustomerDocSnapshot,
  formatSupplyDocSnapshot,
} from "./docFieldSnapshot";

describe("docFieldSnapshot", () => {
  it("formatSupplyDocSnapshot includes party, package, locations, prices, payment, remarks", () => {
    const text = formatSupplyDocSnapshot({
      title: "现货／NVIDIA H100／香港／120 万 CNY",
      status: "HOT",
      packageTag: "SPOT",
      tradeLocations: ["香港", "国内"],
      brand: "NVIDIA",
      model: "H100",
      nicLabel: "4T",
      quantityAvailable: 8,
      moq: 2,
      paymentMethods: ["TT", "USDT"],
      currencies: ["CNY"],
      costMin: 100,
      costMax: 110,
      quoteMin: 120,
      quoteMax: 120,
      offlineCollect: true,
      templateNote: "可验货",
      party: {
        id: "p1",
        name: "甲公司",
        contactName: "张三",
        contactPhone: "13800000000",
        contactEmail: "a@ex.com",
        remarks: "老客户",
      },
    });

    expect(text).toContain("【货源】");
    expect(text).toContain("甲公司");
    expect(text).toContain("张三");
    expect(text).toContain("老客户");
    expect(text).toContain("套餐标签");
    expect(text).toContain("现货");
    expect(text).toContain("香港");
    expect(text).toContain("NVIDIA");
    expect(text).toContain("TT");
    expect(text).toContain("原单价");
    expect(text).toContain("120 万");
    expect(text).toContain("可代收");
    expect(text).toContain("可验货");
  });

  it("formatCustomerDocSnapshot includes party, package, locations, payment, remarks", () => {
    const text = formatCustomerDocSnapshot({
      title: "期货／Dell／海外",
      status: "REAL",
      packageTag: "FORWARD",
      tradeLocations: ["海外"],
      brand: "Dell",
      model: "R760",
      nicLabel: "3T",
      paymentMethods: ["LC"],
      currencies: ["USD"],
      needsOfflineCollect: true,
      templateNote: "急要",
      targetPrice: 50,
      quantityMin: 4,
      quantityMax: 8,
      party: {
        id: "p2",
        name: "乙贸易",
        contactName: "李四",
        remarks: "华南",
      },
    });

    expect(text).toContain("【客源】");
    expect(text).toContain("乙贸易");
    expect(text).toContain("李四");
    expect(text).toContain("华南");
    expect(text).toContain("期货");
    expect(text).toContain("海外");
    expect(text).toContain("Dell");
    expect(text).toContain("LC");
    expect(text).toContain("需要代收");
    expect(text).toContain("急要");
    expect(text).toContain("目标价");
    expect(text).toContain("数量");
  });

  it("omits empty optional fields", () => {
    const text = formatSupplyDocSnapshot({
      title: null,
      status: "CURRENT",
      packageTag: null,
      tradeLocations: [],
      paymentMethods: [],
      currencies: ["CNY"],
      offlineCollect: false,
      party: { id: "p3", name: "丙" },
    });
    expect(text).toContain("【货源】");
    expect(text).toContain("丙");
    expect(text).not.toContain("品牌：");
    expect(text).not.toContain("成本：");
  });
});
