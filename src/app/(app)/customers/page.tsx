import Link from "next/link";
import { IncludeArchivedSoldToggle } from "@/components/IncludeArchivedSoldToggle";
import { ShellPage } from "@/components/ShellPage";
import { IncompleteBadge } from "@/components/supplies/IncompleteBadge";
import { prisma } from "@/lib/db";
import { requireTradingContext } from "@/lib/auth/require";
import {
  INCLUDE_ARCHIVED_SOLD_PARAM,
  customerListStatusWhere,
  parseIncludeArchivedSold,
} from "@/lib/trading/activeStatusFilter";
import { canEditRecords } from "@/lib/trading/permissions";
import { CUSTOMER_STATUS_LABELS } from "@/lib/trading/statusLabels";

export default async function CustomersPage({
  searchParams,
}: {
  searchParams: Promise<{ includeArchivedSold?: string }>;
}) {
  const ctx = await requireTradingContext();
  const canEdit = canEditRecords(ctx);
  const sp = await searchParams;
  const includeArchivedSold = parseIncludeArchivedSold(
    sp.includeArchivedSold ?? sp[INCLUDE_ARCHIVED_SOLD_PARAM],
  );

  const [leads, hiddenCount] = await Promise.all([
    prisma.customerLead.findMany({
      where: customerListStatusWhere(includeArchivedSold),
      orderBy: [{ updatedAt: "desc" }, { createdAt: "desc" }],
      include: {
        party: { select: { name: true } },
        createdBy: { select: { name: true, email: true } },
      },
    }),
    includeArchivedSold
      ? Promise.resolve(0)
      : prisma.customerLead.count({
          where: { status: "ARCHIVED" },
        }),
  ]);

  const real = leads.filter((l) => l.status === "REAL");
  const newest = leads;

  return (
    <ShellPage
      title="客源"
      description="与货源同形状。状态：实客／一般／封存。必选 Party；模版备注 ≠ 时间轴日志。Save Gate 无 §5.2b，仅 C1 标题 + 软缺项徽章。"
    >
      <div className="party-toolbar">
        <div className="party-toolbar__row">
          <p className="party-toolbar__meta">
            共 {leads.length} 笔
            {real.length > 0 ? ` · 实客 ${real.length}` : ""}
            {!includeArchivedSold && hiddenCount > 0
              ? ` · 已隐藏封存 ${hiddenCount}`
              : ""}
            {!canEdit ? " · 唯读" : ""}
          </p>
          <IncludeArchivedSoldToggle
            pathname="/customers"
            includeArchivedSold={includeArchivedSold}
          />
        </div>
        {canEdit ? (
          <Link href="/customers/new" className="btn-primary">
            ＋ 建立客源
          </Link>
        ) : null}
      </div>

      {leads.length === 0 ? (
        <p className="muted">
          {includeArchivedSold
            ? "尚无客源。请先建立 Party，再新增客源。"
            : hiddenCount > 0
              ? "目前仅有封存客源。打开「含封存／已售」可查看。"
              : "尚无客源。请先建立 Party，再新增客源。"}
        </p>
      ) : (
        <>
          {real.length > 0 ? (
            <section className="party-section">
              <h2 className="party-section__title">实客</h2>
              <ul className="party-list">
                {real.map((lead) => (
                  <CustomerCard key={`real-${lead.id}`} lead={lead} />
                ))}
              </ul>
            </section>
          ) : null}

          <section className="party-section">
            <h2 className="party-section__title">最新</h2>
            <ul className="party-list">
              {newest.map((lead) => (
                <CustomerCard key={lead.id} lead={lead} />
              ))}
            </ul>
          </section>
        </>
      )}
    </ShellPage>
  );
}

function CustomerCard({
  lead,
}: {
  lead: {
    id: string;
    recordCode: string;
    title: string;
    status: keyof typeof CUSTOMER_STATUS_LABELS;
    companyName: string | null;
    contactName: string | null;
    quantityMin: number | null;
    quantityMax: number | null;
    targetPrice: number | null;
    currencies: string[];
    isIncomplete: boolean;
    updatedAt: Date;
    party: { name: string };
    createdBy: { name: string | null; email: string };
  };
}) {
  const creator = lead.createdBy.name?.trim() || lead.createdBy.email;
  const headline = lead.title.trim() || lead.companyName || "（无标题）";
  const qty =
    lead.quantityMin != null || lead.quantityMax != null
      ? `数量 ${lead.quantityMin ?? "?"}–${lead.quantityMax ?? "?"}`
      : null;
  const price =
    lead.targetPrice != null
      ? `目标价 ${lead.targetPrice} ${lead.currencies?.join("、") || "CNY"}`
      : null;
  const subBits = [lead.companyName, lead.contactName, qty, price].filter(
    Boolean,
  );

  return (
    <li>
      <Link href={`/customers/${lead.id}`} className="party-card">
        <div className="party-card__row">
          <span className="party-card__name">
            <span className="record-code">{lead.recordCode}</span>
            {headline}
          </span>
          <span
            className={
              lead.status === "REAL"
                ? "party-card__role customer-status--real"
                : "party-card__role"
            }
          >
            {CUSTOMER_STATUS_LABELS[lead.status]}
          </span>
        </div>
        {lead.isIncomplete ? (
          <div style={{ marginTop: "0.4rem" }}>
            <IncompleteBadge creatorDisplayName={creator} compact />
          </div>
        ) : null}
        <div className="party-card__meta">
          {lead.party.name}
          {subBits.length > 0 ? ` · ${subBits.join(" · ")}` : ""}
        </div>
        <div className="party-card__sub">
          发起人 {creator} · 更新{" "}
          {new Intl.DateTimeFormat("zh-HK", {
            timeZone: "Asia/Hong_Kong",
            month: "2-digit",
            day: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
            hour12: false,
          }).format(lead.updatedAt)}
        </div>
      </Link>
    </li>
  );
}
