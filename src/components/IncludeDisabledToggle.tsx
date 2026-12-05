import Link from "next/link";
import {
  INCLUDE_DISABLED_LABEL,
  includeDisabledHref,
} from "@/lib/trading/partyDisabled";

/** List toolbar toggle: default hides 停用; link flips query param. */
export function IncludeDisabledToggle({
  pathname = "/parties",
  includeDisabled,
}: {
  pathname?: "/parties";
  includeDisabled: boolean;
}) {
  const href = includeDisabledHref(pathname, !includeDisabled);

  return (
    <Link
      href={href}
      className={
        includeDisabled ? "list-include-toggle is-on" : "list-include-toggle"
      }
      aria-pressed={includeDisabled}
      title={
        includeDisabled
          ? "目前显示停用联络人；点击改回默认隐藏"
          : "默认隐藏停用联络人；点击一并显示"
      }
    >
      <span className="list-include-toggle__box" aria-hidden="true">
        {includeDisabled ? "✓" : ""}
      </span>
      {INCLUDE_DISABLED_LABEL}
    </Link>
  );
}
