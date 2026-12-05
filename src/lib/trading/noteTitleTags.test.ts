import { describe, expect, it } from "vitest";
import {
  formatNoteEntryTitle,
  resolveNoteTitleTag,
  resolveReminderDueAt,
} from "./noteTitleTags";

describe("noteTitleTags", () => {
  it("prefers custom short title over preset", () => {
    expect(
      resolveNoteTitleTag({ titleTag: "跟进", titleTagCustom: "  下周回访  " }),
    ).toBe("下周回访");
  });

  it("accepts preset tags", () => {
    expect(resolveNoteTitleTag({ titleTag: "重要" })).toBe("重要");
    expect(resolveNoteTitleTag({ titleTag: "预约" })).toBe("预约");
  });

  it("returns null when empty", () => {
    expect(resolveNoteTitleTag({})).toBeNull();
    expect(resolveNoteTitleTag({ titleTag: "  " })).toBeNull();
  });

  it("truncates custom titles to 20 chars", () => {
    const long = "一二三四五六七八九十一二三四五六七八九十";
    expect(resolveNoteTitleTag({ titleTagCustom: long })?.length).toBe(20);
  });

  it("formats NOTE entry title with optional tag", () => {
    expect(
      formatNoteEntryTitle({ actorDisplayName: "A", titleTag: "跟进" }),
    ).toBe("跟进 · A");
    expect(formatNoteEntryTitle({ actorDisplayName: "A" })).toBe("日志 · A");
  });

  it("resolves remind-in-N-days due date", () => {
    const now = new Date("2026-12-05T04:00:00.000Z");
    const due = resolveReminderDueAt(3, now);
    expect(due?.toISOString()).toBe("2026-12-08T04:00:00.000Z");
    expect(resolveReminderDueAt("", now)).toBeNull();
    expect(resolveReminderDueAt(0, now)).toBeNull();
    expect(resolveReminderDueAt(400, now)).toBeNull();
  });
});
