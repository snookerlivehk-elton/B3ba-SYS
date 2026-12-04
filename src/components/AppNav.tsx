import Link from "next/link";
import type { TradingContext } from "@/lib/auth/types";
import { logoutAction } from "@/app/actions/auth";
import { roleLabel } from "@/lib/trading/permissions";

const links = [
  { href: "/supplies", label: "货源" },
  { href: "/customers", label: "客源" },
  { href: "/matches", label: "匹配" },
] as const;

export function AppNav({ ctx }: { ctx: TradingContext }) {
  return (
    <header
      style={{
        display: "flex",
        alignItems: "center",
        gap: "1rem",
        padding: "0.75rem 1.25rem",
        borderBottom: "1px solid #d8dde5",
        background: "#f7f8fa",
      }}
    >
      <Link href="/" style={{ fontWeight: 700, color: "#1a1f2c", textDecoration: "none" }}>
        B3ba-SYS
      </Link>
      <nav style={{ display: "flex", gap: "0.75rem", flex: 1 }}>
        {links.map((l) => (
          <Link key={l.href} href={l.href} style={{ color: "#2b3445", textDecoration: "none" }}>
            {l.label}
          </Link>
        ))}
        {ctx.isSysAdmin ? (
          <Link href="/admin" style={{ color: "#2b3445", textDecoration: "none" }}>
            管理
          </Link>
        ) : null}
      </nav>
      <span style={{ fontSize: "0.875rem", color: "#5a6475" }}>
        {ctx.name || ctx.email} · {roleLabel(ctx.role)}
      </span>
      <form action={logoutAction}>
        <button type="submit" style={{ cursor: "pointer" }}>
          退出
        </button>
      </form>
    </header>
  );
}
