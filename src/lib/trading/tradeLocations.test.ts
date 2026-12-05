import { describe, expect, it } from "vitest";
import {
  TRADE_LOCATION_OPTIONS,
  extractTradeLocationsFromText,
  normalizeTradeLocation,
  normalizeTradeLocations,
} from "./tradeLocations";

describe("tradeLocations", () => {
  it("locks to 国内／香港／海外", () => {
    expect([...TRADE_LOCATION_OPTIONS]).toEqual(["国内", "香港", "海外"]);
  });

  it("maps mainland cities to 国内 and keeps 香港", () => {
    expect(normalizeTradeLocation("深圳")).toBe("国内");
    expect(normalizeTradeLocation("上海")).toBe("国内");
    expect(normalizeTradeLocation("香港")).toBe("香港");
    expect(normalizeTradeLocation("新加坡")).toBe("海外");
    expect(normalizeTradeLocations(["深圳", "香港", "深圳"])).toEqual([
      "国内",
      "香港",
    ]);
  });

  it("extracts locations from free text including city aliases", () => {
    expect(extractTradeLocationsFromText("现货 深圳／香港 TT")).toEqual([
      "香港",
      "国内",
    ]);
    expect(extractTradeLocationsFromText("海外仓 Singapore")).toContain("海外");
  });
});
