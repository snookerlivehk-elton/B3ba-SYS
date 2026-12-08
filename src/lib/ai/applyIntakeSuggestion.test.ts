import { describe, expect, it } from "vitest";
import {
  matchMultiSelectValues,
  titleAfterIntakeApply,
  titleFromIntakeSuggestion,
} from "./applyIntakeSuggestion";

describe("matchMultiSelectValues", () => {
  const options = ["LC", "SBLC", "TT", "COD", "预付", "共管", "本票", "USDT"];

  it("maps synonym labels onto checkbox option codes", () => {
    const { matched, unmatched } = matchMultiSelectValues(
      ["预付", "信用证", "L/C", "預付"],
      options,
    );
    expect(matched).toEqual(["预付", "LC"]);
    expect(unmatched).toEqual([]);
  });

  it("keeps unknown tokens as unmatched customs", () => {
    const { matched, unmatched } = matchMultiSelectValues(
      ["TT", "分期"],
      options,
    );
    expect(matched).toEqual(["TT"]);
    expect(unmatched).toEqual(["分期"]);
  });
});

describe("titleFromIntakeSuggestion / titleAfterIntakeApply", () => {
  it("builds title with existing auto-title builder after AI patch", () => {
    expect(
      titleFromIntakeSuggestion({
        packageTag: "FORWARD",
        brand: "超微Supermicro",
        model: "B300",
        nicLabel: "3T",
        tradeLocations: ["国内"],
        quoteMin: 1400,
        quoteMax: 1700,
        currencies: ["CNY"],
      }),
    ).toBe("期货 · 超微Supermicro B300 3T · 国内 · 1400 – 1700 万 CNY");
  });

  it("regenerates title merging suggestion over current form snapshot", () => {
    expect(
      titleAfterIntakeApply(
        {
          packageTag: "FORWARD",
          brand: "超微Supermicro",
          model: "B300",
          nicLabel: "3T",
          currencies: ["CNY"],
        },
        {
          packageTag: "SPOT",
          brand: "Old",
          tradeLocations: ["香港"],
          quoteMin: 10,
          currencies: ["USD"],
        },
      ),
    ).toBe("期货 · 超微Supermicro B300 3T · 香港 · 10 万 CNY");
  });
});
