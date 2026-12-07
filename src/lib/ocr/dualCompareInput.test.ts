import { describe, expect, it } from "vitest";
import {
  validateDualCompareInput,
  validateDualCompareSideInput,
} from "./dualCompareInput";

describe("validateDualCompareSideInput", () => {
  it("rejects empty side", () => {
    expect(
      validateDualCompareSideInput(
        { pasteText: "", attachmentId: null, hasFile: false },
        "原文",
        true,
      ),
    ).toMatch(/文件A/);
  });

  it("allows paste-only without vision", () => {
    expect(
      validateDualCompareSideInput(
        { pasteText: "合约A", attachmentId: null, hasFile: false },
        "签回",
        false,
      ),
    ).toBeNull();
  });

  it("rejects file without vision when no paste", () => {
    expect(
      validateDualCompareSideInput(
        { pasteText: "", attachmentId: null, hasFile: true },
        "原文",
        false,
      ),
    ).toMatch(/OpenRouter/);
  });
});

describe("validateDualCompareInput", () => {
  it("requires both sides", () => {
    expect(
      validateDualCompareInput({
        sideA: { pasteText: "A", attachmentId: null, hasFile: false },
        sideB: { pasteText: "", attachmentId: null, hasFile: false },
        visionReady: true,
      }),
    ).toMatch(/文件B/);
  });

  it("passes when both sides have paste", () => {
    expect(
      validateDualCompareInput({
        sideA: { pasteText: "原文", attachmentId: null, hasFile: false },
        sideB: { pasteText: "签回", attachmentId: null, hasFile: false },
        visionReady: false,
      }),
    ).toBeNull();
  });

  it("standalone rejects attachment-only without file or paste", () => {
    expect(
      validateDualCompareInput({
        mode: "standalone",
        sideA: {
          pasteText: "",
          attachmentId: "att-1",
          hasFile: false,
        },
        sideB: { pasteText: "签回", attachmentId: null, hasFile: false },
        visionReady: true,
      }),
    ).toMatch(/文件A/);
  });

  it("standalone accepts file＋paste without attachment pick", () => {
    expect(
      validateDualCompareInput({
        mode: "standalone",
        sideA: { pasteText: "", attachmentId: null, hasFile: true },
        sideB: { pasteText: "签回文字", attachmentId: null, hasFile: false },
        visionReady: true,
      }),
    ).toBeNull();
  });

  it("standalone accepts client-rasterized images without raw file", () => {
    expect(
      validateDualCompareInput({
        mode: "standalone",
        sideA: {
          pasteText: "",
          attachmentId: null,
          hasFile: false,
          hasImages: true,
        },
        sideB: {
          pasteText: "",
          attachmentId: null,
          hasFile: false,
          hasImages: true,
        },
        visionReady: true,
      }),
    ).toBeNull();
  });
});
