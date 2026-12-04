import Link from "next/link";
import { ShellPage } from "@/components/ShellPage";
import { IncompleteBadge } from "@/components/supplies/IncompleteBadge";
import { prisma } from "@/lib/db";
import { requireTradingContext } from "@/lib/auth/require";
import {
  CUSTOMER_STATUS_LABELS,
  PARTY_ROLE_LABELS,
  SUPPLY_STATUS_LABELS,
} from "@/lib/trading/statusLabels";
import {
  buildTodoItems,
  parseTodoFilter,
  TODO_STALE_DAYS,
  type TodoFilter,
  type TodoItem,
  type TodoKind,
} from "@/lib/trading/todoItems";

const FILTERS: { id: TodoFilter; label: string }[] = [
  { id: "all", label: "全部" },
  { id: "stale", label: "逾時" },
  { id: "incomplete", label: "不完整" },
];

function formatActivity(date: Date): string {
  return new Intl.DateTimeFormat("zh-HK", {
    timeZone: "Asia/Hong_Kong",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

function kindLabel(kind: TodoKind): string {
  return kind === "supply" ? "货源" : "客源";
}

function statusLabel(kind: TodoKind, status: string): string {
  if (kind === "supply") {
    return (
      SUPPLY_STATUS_LABELS[status as keyof typeof SUPPLY_STATUS_LABELS] ??
      status
    );
  }
  return (
    CUSTOMER_STATUS_LABELS[status as keyof typeof CUSTOMER_STATUS_LABELS] ??
    status
  );
}

function hrefFor(item: TodoItem): string {
  return item.kind === "supply"
    ? `/supplies/${item.id}`
    : `/customers/${item.id}`;
}

export default async function TodosPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string }>;
}) {
  await requireTradingContext();
  const params = await searchParams;
  const filter = parseTodoFilter(params.filter);

  const [supplies, customers] = await Promise.all([
    prisma.supplyOffer.findMany({
      select: {
        id: true,
        status: true,
        isIncomplete: true,
        lastTimelineAt: true,
        updatedAt: true,
        createdAt: true,
        title: true,
        brand: true,
        model: true,
        goodsForm: true,
        party: { select: { name: true, role: true } },
        createdBy: { select: { name: true, email: true } },
      },
    }),
    prisma.customerLead.findMany({
      select: {
        id: true,
        status: true,
        isIncomplete: true,
        lastTimelineAt: true,
        updatedAt: true,
        createdAt: true,
        title: true,
        companyName: true,
        party: { select: { name: true, role: true } },
        createdBy: { select: { name: true, email: true } },
      },
    }),
  ]);

  const supplyById = new Map(supplies.map((s) => [s.id, s]));
  const customerById = new Map(customers.map((c) => [c.id, c]));

  const candidates = [
    ...supplies.map((s) => ({
      id: s.id,
      kind: "supply" as const,
      status: s.status,
      isIncomplete: s.isIncomplete,
      lastTimelineAt: s.lastTimelineAt,
      updatedAt: s.updatedAt,
      createdAt: s.createdAt,
    })),
    ...customers.map((c) => ({
      id: c.id,
      kind: "customer" as const,
      status: c.status,
      isIncomplete: c.isIncomplete,
      lastTimelineAt: c.lastTimelineAt,
      updatedAt: c.updatedAt,
      createdAt: c.createdAt,
    })),
  ];

  const items = buildTodoItems(candidates, { filter });
  const allCount = buildTodoItems(candidates, { filter: "all" }).length;
  const staleCount = buildTodoItems(candidates, { filter: "stale" }).length;
  const incompleteCount = buildTodoItems(candidates, {
    filter: "incomplete",
  }).length;

  return (
    <ShellPage
      title="待办"
      description={`货源在售／热门、客源实客／一般逾 ${TODO_STALE_DAYS} 天无内容／状态更新，以及资料不完整的货／客。点进详情更新后会离开逾时列表。`}
    >
      <div className="todo-filters" role="tablist" aria-label="待办筛选">
        {FILTERS.map((f) => {
          const count =
            f.id === "all"
              ? allCount
              : f.id === "stale"
                ? staleCount
                : incompleteCount;
          const active = filter === f.id;
          const href =
            f.id === "all" ? "/todos" : `/todos?filter=${f.id}`;
          return (
            <Link
              key={f.id}
              href={href}
              role="tab"
              aria-selected={active}
              className={
                active ? "todo-filters__btn is-active" : "todo-filters__btn"
              }
            >
              {f.label}
              <span className="todo-filters__count">{count}</span>
            </Link>
          );
        })}
      </div>

      <p className="party-toolbar__meta" style={{ marginBottom: "0.85rem" }}>
        共 {items.length} 笔
      </p>

      {items.length === 0 ? (
        <p className="muted">目前没有符合条件的待办。</p>
      ) : (
        <ul className="party-list">
          {items.map((item) => {
            const creator =
              item.kind === "supply"
                ? supplyById.get(item.id)?.createdBy
                : customerById.get(item.id)?.createdBy;
            const party =
              item.kind === "supply"
                ? supplyById.get(item.id)?.party
                : customerById.get(item.id)?.party;
            const creatorName =
              creator?.name?.trim() || creator?.email || "—";

            let headline = "（无标题）";
            if (item.kind === "supply") {
              const s = supplyById.get(item.id);
              headline =
                s?.title?.trim() ||
                [s?.brand, s?.model].filter(Boolean).join(" ") ||
                s?.goodsForm ||
                "（无标题）";
            } else {
              const c = customerById.get(item.id);
              headline = c?.title?.trim() || c?.companyName || "（无标题）";
            }

            return (
              <li key={`${item.kind}-${item.id}`}>
                <Link href={hrefFor(item)} className="party-card">
                  <div className="party-card__row">
                    <span className="party-card__name">{headline}</span>
                    <span className="party-card__role">
                      {kindLabel(item.kind)} · {statusLabel(item.kind, item.status)}
                    </span>
                  </div>
                  <div className="todo-reasons">
                    {item.reasons.includes("stale") ? (
                      <span className="todo-chip todo-chip--stale">
                        逾时
                        {item.staleDays != null
                          ? ` ${item.staleDays} 天`
                          : ""}
                      </span>
                    ) : null}
                    {item.reasons.includes("incomplete") ? (
                      <IncompleteBadge
                        creatorDisplayName={creatorName}
                        compact
                      />
                    ) : null}
                  </div>
                  <div className="party-card__meta">
                    {party
                      ? `${party.name}（${PARTY_ROLE_LABELS[party.role]}）`
                      : null}
                  </div>
                  <div className="party-card__sub">
                    发起人 {creatorName} · 上次活动{" "}
                    {formatActivity(item.lastActivityAt)}
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </ShellPage>
  );
}
