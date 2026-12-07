import Link from "next/link";
import type { TradingContext } from "@/lib/auth/types";
import { logoutAction } from "@/app/actions/auth";
import { roleLabel } from "@/lib/trading/permissions";

/**
 * Primary IA (prefs): 货源／客源／联络人／搜索／待办／文件生成／文件比對／设定.
 * Matching is not primary nav. 「文件比對」 must sit immediately before 「设定」
 * so ~390px users who scroll to the end still see it (not only before 文件生成).
 */
const links = [
  { href: "/supplies", label: "货源" },
  { href: "/customers", label: "客源" },
  { href: "/parties", label: "联络人" },
  { href: "/search", label: "搜索" },
  { href: "/todos", label: "待办" },
  { href: "/documents", label: "文件生成" },
  { href: "/compare", label: "文件比對" },
  { href: "/settings", label: "设定" },
] as const;

export function AppNav({ ctx }: { ctx: TradingContext }) {
  return (
    <header className="app-nav">
      <div className="app-nav__top">
        <Link href="/" className="app-nav__brand">
          VH systems
        </Link>
        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <span className="app-nav__user">
            {[ctx.name?.trim() || ctx.email, roleLabel(ctx.role), !ctx.canEdit ? "唯读" : null]
              .filter(Boolean)
              .join(" · ")}
          </span>
          <form action={logoutAction}>
            <button type="submit" className="app-nav__logout">
              登出
            </button>
          </form>
        </div>
      </div>
      {/* data-nav-ia marks the live chip strip for hot-reload / DOM checks */}
      <nav className="app-nav__links" aria-label="主导航" data-nav-ia="v2-compare-before-settings">
        {links.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className="app-nav__link"
            data-nav-href={l.href}
          >
            {l.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
