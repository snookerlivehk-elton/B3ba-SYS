import Link from "next/link";
import {
  INCLUDE_ARCHIVED_SOLD_LABEL,
  includeArchivedSoldHref,
} from "@/lib/trading/activeStatusFilter";

/** List toolbar toggle: default hides 封存／已售; link flips query param. */
export function IncludeArchivedSoldToggle({
  pathname,
  includeArchivedSold,
}: {
  pathname: "/supplies" | "/customers";
  includeArchivedSold: boolean;
}) {
  const href = includeArchivedSoldHref(pathname, !includeArchivedSold);

  return (
    <Link
      href={href}
      className={
        includeArchivedSold
          ? "list-include-toggle is-on"
          : "list-include-toggle"
      }
      aria-pressed={includeArchivedSold}
      title={
        includeArchivedSold
          ? "目前显示封存／已售；点击改回默认隐藏"
          : "默认隐藏封存／已售；点击一并显示"
      }
    >
      <span className="list-include-toggle__box" aria-hidden="true">
        {includeArchivedSold ? "✓" : ""}
      </span>
      {INCLUDE_ARCHIVED_SOLD_LABEL}
    </Link>
  );
}
