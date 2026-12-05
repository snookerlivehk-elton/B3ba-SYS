import Link from "next/link";
import type { ReactNode } from "react";
import { PARTY_ROLE_LABELS } from "@/lib/trading/statusLabels";
import type { PartyRole } from "@prisma/client";

function displayValue(value?: ReactNode): ReactNode {
  if (value == null) return "—";
  if (typeof value === "string" && !value.trim()) return "—";
  if (typeof value === "number" && Number.isNaN(value)) return "—";
  return value;
}

export function DetailViewRow({
  label,
  value,
}: {
  label: string;
  value?: ReactNode;
}) {
  return (
    <div className="detail-view__row">
      <dt className="detail-view__label">{label}</dt>
      <dd className="detail-view__value">{displayValue(value)}</dd>
    </div>
  );
}

export function DetailViewList({ children }: { children: ReactNode }) {
  return <dl className="detail-view">{children}</dl>;
}

export function DetailPartyValue({
  name,
  role,
  href,
}: {
  name: string;
  role: PartyRole;
  href?: string;
}) {
  const label = `${name}（${PARTY_ROLE_LABELS[role]}）`;
  if (href) {
    return (
      <Link href={href} className="detail-view__link">
        {label}
      </Link>
    );
  }
  return <>{label}</>;
}
