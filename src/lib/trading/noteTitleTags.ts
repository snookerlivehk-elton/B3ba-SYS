/** Preset NOTE title tags + custom short title support. */

export const NOTE_TITLE_TAG_PRESETS = ["跟进", "重要", "预约"] as const;

export type NoteTitleTagPreset = (typeof NOTE_TITLE_TAG_PRESETS)[number];

export const NOTE_TITLE_TAG_MAX_LEN = 20;

export function isNoteTitleTagPreset(value: string): value is NoteTitleTagPreset {
  return (NOTE_TITLE_TAG_PRESETS as readonly string[]).includes(value);
}

/** Prefer custom short title; else preset radio; empty → null. */
export function resolveNoteTitleTag(args: {
  titleTag?: string | null;
  titleTagCustom?: string | null;
}): string | null {
  const custom = String(args.titleTagCustom ?? "").trim();
  if (custom) return custom.slice(0, NOTE_TITLE_TAG_MAX_LEN);
  const preset = String(args.titleTag ?? "").trim();
  if (!preset) return null;
  if (isNoteTitleTagPreset(preset)) return preset;
  return preset.slice(0, NOTE_TITLE_TAG_MAX_LEN);
}

export function resolveNoteTitleTagFromForm(formData: FormData): string | null {
  return resolveNoteTitleTag({
    titleTag: String(formData.get("titleTag") || ""),
    titleTagCustom: String(formData.get("titleTagCustom") || ""),
  });
}

/** Build display title for a timeline NOTE entry. */
export function formatNoteEntryTitle(args: {
  actorDisplayName: string;
  titleTag?: string | null;
}): string {
  const tag = args.titleTag?.trim();
  if (tag) return `${tag} · ${args.actorDisplayName}`;
  return `日志 · ${args.actorDisplayName}`;
}

/**
 * Parse optional「N 天后提醒」. Returns due Date or null when unset/invalid.
 * Accepts 1–365 days.
 */
export function resolveReminderDueAt(
  remindInDays: string | number | null | undefined,
  now: Date = new Date(),
): Date | null {
  if (remindInDays == null || remindInDays === "") return null;
  const days = typeof remindInDays === "number" ? remindInDays : Number(remindInDays);
  if (!Number.isFinite(days) || days <= 0 || days > 365) return null;
  return new Date(now.getTime() + Math.floor(days) * 24 * 60 * 60 * 1000);
}

export function resolveReminderDueAtFromForm(
  formData: FormData,
  now: Date = new Date(),
): Date | null {
  return resolveReminderDueAt(String(formData.get("remindInDays") || ""), now);
}
