import Link from "next/link";
import type { TradingContext } from "@/lib/auth/types";
import { logoutAction } from "@/app/actions/auth";
import { roleLabel } from "@/lib/trading/permissions";

/** Primary IA (2026-12-05): 货源／客源／联络人／搜索／待办／文件生成／设定. Matching is not primary nav. */
const links = [
  { href: "/supplies", label: "货源" },
  { href: "/customers", label: "客源" },
  { href: "/parties", label: "联络人" },
  { href: "/search", label: "搜索" },
  { href: "/todos", label: "待办" },
  { href: "/documents", label: "文件生成" },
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
      <nav className="app-nav__links" aria-label="主导航">
        {links.map((l) => (
          <Link key={l.href} href={l.href} className="app-nav__link">
            {l.label}
          </Link>
        ))}
        {ctx.isSysAdmin ? (
          <Link href="/settings" className="app-nav__link">
            设定
          </Link>
        ) : null}
      </nav>
    </header>
  );
}
