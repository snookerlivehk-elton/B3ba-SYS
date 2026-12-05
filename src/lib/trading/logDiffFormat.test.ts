import { describe, expect, it } from "vitest";
import {
  EMPTY_LOG_VALUE,
  LOG_DIFF_VALUE_MAX,
  displayLogValue,
  formatFieldDiffTitle,
  truncateLogValue,
} from "./logDiffFormat";

describe("logDiffFormat", () => {
  it("formats quantity-style before → after titles", () => {
    expect(formatFieldDiffTitle("可售数量", "8", "256")).toBe(
      "可售数量 : 8 -> 256",
    );
  });

  it("treats null / blank as （空）", () => {
    expect(displayLogValue(null)).toBe(EMPTY_LOG_VALUE);
    expect(displayLogValue("")).toBe(EMPTY_LOG_VALUE);
    expect(displayLogValue("  ")).toBe(EMPTY_LOG_VALUE);
    expect(displayLogValue(0)).toBe("0");
  });

  it("truncates long values and collapses whitespace", () => {
    const long = `${"甲".repeat(LOG_DIFF_VALUE_MAX + 20)}\n换行`;
    const truncated = truncateLogValue(long);
    expect(truncated.endsWith("…")).toBe(true);
    expect(truncated.length).toBe(LOG_DIFF_VALUE_MAX);
    expect(truncated.includes("\n")).toBe(false);

    const title = formatFieldDiffTitle("模版备注", long, "短");
    expect(title.startsWith("模版备注 : ")).toBe(true);
    expect(title.endsWith(" -> 短")).toBe(true);
    expect(title.length).toBeLessThan(long.length);
  });
});
