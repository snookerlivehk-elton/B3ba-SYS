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

const FILTERS: { id: TodoFilter | "reminder"; label: string }[] = [
  { id: "all", label: "全部" },
  { id: "stale", label: "逾时" },
  { id: "incomplete", label: "不完整" },
  { id: "reminder", label: "预约" },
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

function parseFilter(raw: string | null | undefined): TodoFilter | "reminder" {
  if (raw === "reminder") return "reminder";
  return parseTodoFilter(raw);
}

export default async function TodosPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string }>;
}) {
  await requireTradingContext();
  const params = await searchParams;
  const filter = parseFilter(params.filter);

  const [supplies, customers, reminders] = await Promise.all([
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
    prisma.reminderTodo.findMany({
      where: { completedAt: null },
      orderBy: { dueAt: "asc" },
      include: {
        createdBy: { select: { name: true, email: true } },
        supplyOffer: {
          select: {
            id: true,
            title: true,
            brand: true,
            model: true,
            party: { select: { name: true, role: true } },
          },
        },
        customerLead: {
          select: {
            id: true,
            title: true,
            companyName: true,
            party: { select: { name: true, role: true } },
          },
        },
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

  const systemFilter: TodoFilter =
    filter === "reminder" ? "all" : filter;
  const items =
    filter === "reminder"
      ? []
      : buildTodoItems(candidates, { filter: systemFilter });
  const allCount = buildTodoItems(candidates, { filter: "all" }).length;
  const staleCount = buildTodoItems(candidates, { filter: "stale" }).length;
  const incompleteCount = buildTodoItems(candidates, {
    filter: "incomplete",
  }).length;
  const reminderCount = reminders.length;

  const showSystem = filter !== "reminder";
  const showReminders = filter === "all" || filter === "reminder";
  const visibleCount =
    (showSystem ? items.length : 0) + (showReminders ? reminders.length : 0);

  return (
    <ShellPage
      title="待办"
      description={`货源在售／热门、客源实客／一般逾 ${TODO_STALE_DAYS} 天无内容／状态更新，资料不完整，以及日志预约提醒。点进详情更新后会离开逾时列表。`}
    >
      <div className="todo-filters" role="tablist" aria-label="待办筛选">
        {FILTERS.map((f) => {
          const count =
            f.id === "all"
              ? allCount + reminderCount
              : f.id === "stale"
                ? staleCount
                : f.id === "incomplete"
                  ? incompleteCount
                  : reminderCount;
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
        共 {visibleCount} 笔
      </p>

      {visibleCount === 0 ? (
        <p className="muted">目前没有符合条件的待办。</p>
      ) : (
        <ul className="party-list">
          {showReminders
            ? reminders.map((r) => {
                const kind = r.supplyOfferId ? "supply" : "customer";
                const href = r.supplyOfferId
                  ? `/supplies/${r.supplyOfferId}/timeline`
                  : `/customers/${r.customerLeadId}/timeline`;
                const subject =
                  r.supplyOffer?.title?.trim() ||
                  [r.supplyOffer?.brand, r.supplyOffer?.model]
                    .filter(Boolean)
                    .join(" ") ||
                  r.customerLead?.title?.trim() ||
                  r.customerLead?.companyName ||
                  "（无标题）";
                const party =
                  r.supplyOffer?.party || r.customerLead?.party || null;
                const creator =
                  r.createdBy.name?.trim() || r.createdBy.email || "—";
                return (
                  <li key={`reminder-${r.id}`}>
                    <Link href={href} className="party-card">
                      <div className="party-card__row">
                        <span className="party-card__name">
                          {r.titleTag ? `${r.titleTag} · ` : ""}
                          {r.title}
                        </span>
                        <span className="party-card__role">
                          {kindLabel(kind)} · 预约
                        </span>
                      </div>
                      <div className="todo-reasons">
                        <span className="todo-chip todo-chip--reminder">
                          提醒 {formatActivity(r.dueAt)}
                        </span>
                      </div>
                      <div className="party-card__meta">
                        {subject}
                        {party
                          ? ` · ${party.name}（${PARTY_ROLE_LABELS[party.role]}）`
                          : null}
                      </div>
                      <div className="party-card__sub">
                        建立者 {creator}
                        {r.body ? ` · ${r.body.slice(0, 80)}` : ""}
                      </div>
                    </Link>
                  </li>
                );
              })
            : null}

          {showSystem
            ? items.map((item) => {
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
                  headline =
                    c?.title?.trim() || c?.companyName || "（无标题）";
                }

                return (
                  <li key={`${item.kind}-${item.id}`}>
                    <Link href={hrefFor(item)} className="party-card">
                      <div className="party-card__row">
                        <span className="party-card__name">{headline}</span>
                        <span className="party-card__role">
                          {kindLabel(item.kind)} ·{" "}
                          {statusLabel(item.kind, item.status)}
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
              })
            : null}
        </ul>
      )}
    </ShellPage>
  );
}
