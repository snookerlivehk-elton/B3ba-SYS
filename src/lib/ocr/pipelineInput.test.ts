import { describe, expect, it } from "vitest";
import {
  emptyOcrDraftMessage,
  validateOcrPipelineInput,
} from "./pipelineInput";

describe("validateOcrPipelineInput", () => {
  it("rejects empty paste with no attachment (contract)", () => {
    expect(
      validateOcrPipelineInput({
        kind: "contract",
        pasteText: "  ",
        attachmentId: null,
        visionReady: false,
      }),
    ).toMatch(/请先贴上合约文字/);
  });

  it("rejects empty paste with no attachment (spec)", () => {
    expect(
      validateOcrPipelineInput({
        kind: "spec",
        pasteText: "",
        attachmentId: "",
        visionReady: true,
      }),
    ).toMatch(/规格／BOM/);
  });

  it("allows paste-only without OpenRouter", () => {
    expect(
      validateOcrPipelineInput({
        kind: "contract",
        pasteText: "合约正文",
        attachmentId: null,
        visionReady: false,
      }),
    ).toBeNull();
  });

  it("requires OpenRouter when attachment OCR with no paste", () => {
    const msg = validateOcrPipelineInput({
      kind: "contract",
      pasteText: "",
      attachmentId: "att_1",
      visionReady: false,
    });
    expect(msg).toMatch(/OpenRouter API Key/);
    expect(msg).not.toMatch(/OCR 未配置/);
  });

  it("allows attachment when Vision ready even without paste", () => {
    expect(
      validateOcrPipelineInput({
        kind: "contract",
        pasteText: "",
        attachmentId: "att_1",
        visionReady: true,
      }),
    ).toBeNull();
  });

  it("allows attachment without Vision when paste present", () => {
    expect(
      validateOcrPipelineInput({
        kind: "spec",
        pasteText: "BOM 行",
        attachmentId: "att_1",
        visionReady: false,
      }),
    ).toBeNull();
  });
});

describe("emptyOcrDraftMessage", () => {
  it("mentions OpenRouter when attachment but Vision missing", () => {
    expect(
      emptyOcrDraftMessage({
        kind: "contract",
        attachmentId: "att_1",
        visionReady: false,
      }),
    ).toMatch(/OpenRouter/);
  });

  it("asks to paste when no attachment", () => {
    expect(
      emptyOcrDraftMessage({
        kind: "contract",
        attachmentId: null,
        visionReady: false,
      }),
    ).toMatch(/贴上合约/);
  });

  it("surfaces provider note and role label", () => {
    const msg = emptyOcrDraftMessage({
      kind: "contract",
      attachmentId: "file",
      visionReady: true,
      ocrNote: "PDF 未转成页图",
      roleLabel: "合约原文",
    });
    expect(msg).toMatch(/PDF 未转成页图/);
    expect(msg).toMatch(/合约原文/);
  });
});
