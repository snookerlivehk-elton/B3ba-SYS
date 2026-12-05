import { describe, expect, it } from "vitest";
import {
  formatRecordCode,
  parseRecordCodeSeq,
  RECORD_CODE_PREFIX,
} from "./recordCode";

describe("formatRecordCode", () => {
  it("formats supply／customer／party prefixes with 5-digit pad", () => {
    expect(formatRecordCode("supply", 1)).toBe("S00001");
    expect(formatRecordCode("customer", 12)).toBe("D00012");
    expect(formatRecordCode("party", 99999)).toBe("C99999");
  });

  it("rejects non-positive sequences", () => {
    expect(() => formatRecordCode("supply", 0)).toThrow();
    expect(() => formatRecordCode("party", 1.5)).toThrow();
  });
});

describe("parseRecordCodeSeq", () => {
  it("parses matching prefixes", () => {
    expect(parseRecordCodeSeq("supply", "S00007")).toBe(7);
    expect(parseRecordCodeSeq("customer", "d00003")).toBe(3);
    expect(parseRecordCodeSeq("party", "C42")).toBe(42);
  });

  it("rejects wrong prefix or junk", () => {
    expect(parseRecordCodeSeq("supply", "D00001")).toBeNull();
    expect(parseRecordCodeSeq("party", "CXX")).toBeNull();
    expect(parseRecordCodeSeq("customer", "")).toBeNull();
  });
});

describe("RECORD_CODE_PREFIX", () => {
  it("locks Snooker prefixes", () => {
    expect(RECORD_CODE_PREFIX).toEqual({
      supply: "S",
      customer: "D",
      party: "C",
    });
  });
});
