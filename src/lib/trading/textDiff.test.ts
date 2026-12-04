import { describe, expect, it } from "vitest";
import { diffLines, summarizeDiff } from "./textDiff";

describe("diffLines", () => {
  it("marks additions and deletions", () => {
    const chunks = diffLines("甲\n乙\n丙", "甲\n乙改\n丙\n丁");
    const ops = chunks.map((c) => c.op);
    expect(ops).toContain("del");
    expect(ops).toContain("add");
    expect(ops).toContain("equal");
  });

  it("reports no changes when equal", () => {
    const summary = summarizeDiff("同一段\n文字", "同一段\n文字");
    expect(summary.hasChanges).toBe(false);
    expect(summary.addedLines).toBe(0);
    expect(summary.deletedLines).toBe(0);
  });

  it("counts line adds/deletes", () => {
    const summary = summarizeDiff("A\nB", "A\nC\nD");
    expect(summary.deletedLines).toBe(1);
    expect(summary.addedLines).toBe(2);
    expect(summary.hasChanges).toBe(true);
  });
});
