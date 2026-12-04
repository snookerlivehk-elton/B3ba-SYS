import { AppNav } from "@/components/AppNav";
import { requireTradingContext } from "@/lib/auth/require";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const ctx = await requireTradingContext();
  return (
    <div style={{ minHeight: "100vh", background: "#f4f6f9" }}>
      <AppNav ctx={ctx} />
      {children}
    </div>
  );
}
