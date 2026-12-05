import type { TradingContext } from "@/lib/auth/types";
import { canManageSettings } from "@/lib/trading/permissions";

export type SettingsCategoryId =
  | "users"
  | "ai-models"
  | "currencies"
  | "trade-terms"
  | "document-templates"
  | "spec-categories";

export type SettingsCategory = {
  id: SettingsCategoryId;
  href: string;
  title: string;
  description: string;
  /** SYS_ADMIN-only category */
  adminOnly: boolean;
};

/** Settings hub categories — one button → one subpage. */
export const SETTINGS_CATEGORIES: SettingsCategory[] = [
  {
    id: "users",
    href: "/settings/users",
    title: "使用者",
    description: "帐号、角色、canEdit 与启用状态",
    adminOnly: true,
  },
  {
    id: "ai-models",
    href: "/settings/ai-models",
    title: "AI 模型",
    description: "OpenRouter 文字／Vision 模型槽",
    adminOnly: true,
  },
  {
    id: "currencies",
    href: "/settings/currencies",
    title: "币种",
    description: "币种字典（默认 CNY）",
    adminOnly: true,
  },
  {
    id: "trade-terms",
    href: "/settings/trade-terms",
    title: "贸易条款",
    description: "付款方式等多选字典",
    adminOnly: true,
  },
  {
    id: "document-templates",
    href: "/settings/document-templates",
    title: "文件／范本",
    description: "文件生成种类与生成说明",
    adminOnly: false,
  },
  {
    id: "spec-categories",
    href: "/settings/spec-categories",
    title: "规格分类",
    description: "SpecCategory 字典（后续迭代）",
    adminOnly: true,
  },
];

export function settingsCategoriesFor(ctx: TradingContext): SettingsCategory[] {
  const isAdmin = canManageSettings(ctx);
  return SETTINGS_CATEGORIES.filter((c) => (c.adminOnly ? isAdmin : true));
}
