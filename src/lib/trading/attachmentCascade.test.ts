import { describe, expect, it } from "vitest";
import {
  emptyCascadeSummary,
  formatCascadeDeleteSuffix,
  totalCascadedExtracts,
} from "./attachmentCascade";

describe("attachmentCascade", () => {
  it("formats empty cascade as empty suffix", () => {
    expect(formatCascadeDeleteSuffix(emptyCascadeSummary())).toBe("");
    expect(totalCascadedExtracts(emptyCascadeSummary())).toBe(0);
  });

  it("formats contract + SPEC extract counts", () => {
    const summary = {
      contractTextCount: 2,
      attachmentTextCount: 1,
      pdfStorageKeys: ["a/b.pdf"],
    };
    expect(formatCascadeDeleteSuffix(summary)).toBe(
      "，并清除 2 笔合约文字、1 笔规格提取",
    );
    expect(totalCascadedExtracts(summary)).toBe(3);
  });

  it("formats single side only", () => {
    expect(
      formatCascadeDeleteSuffix({
        contractTextCount: 0,
        attachmentTextCount: 3,
        pdfStorageKeys: [],
      }),
    ).toBe("，并清除 3 笔规格提取");
  });
});
