import { AppNav } from "@/components/AppNav";
import { requireTradingContext } from "@/lib/auth/require";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await requireTradingContext();
  return (
    <div className="app-shell">
      <AppNav ctx={ctx} />
      {children}
    </div>
  );
}
