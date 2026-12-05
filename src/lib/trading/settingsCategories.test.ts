import { describe, expect, it } from "vitest";
import type { TradingContext } from "@/lib/auth/types";
import {
  SETTINGS_CATEGORIES,
  settingsCategoriesFor,
} from "./settingsCategories";

function ctx(
  partial: Partial<TradingContext> & Pick<TradingContext, "userId" | "role">,
): TradingContext {
  return {
    email: `${partial.userId}@demo`,
    name: null,
    isSysAdmin: partial.role === "SYS_ADMIN",
    canEdit: partial.canEdit ?? true,
    tradingActive: true,
    ...partial,
  };
}

describe("settingsCategories", () => {
  it("lists hub categories covering current settings surfaces", () => {
    const ids = SETTINGS_CATEGORIES.map((c) => c.id);
    expect(ids).toEqual([
      "users",
      "ai-models",
      "currencies",
      "trade-terms",
      "document-templates",
      "spec-categories",
    ]);
  });

  it("shows document templates to USER; admin categories to SYS_ADMIN only", () => {
    const editor = ctx({ userId: "editor", role: "USER", canEdit: true });
    const admin = ctx({ userId: "admin", role: "SYS_ADMIN", canEdit: true });

    expect(settingsCategoriesFor(editor).map((c) => c.id)).toEqual([
      "document-templates",
    ]);
    expect(settingsCategoriesFor(admin).map((c) => c.id)).toEqual(
      SETTINGS_CATEGORIES.map((c) => c.id),
    );
  });
});
