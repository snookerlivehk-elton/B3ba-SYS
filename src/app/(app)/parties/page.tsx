import Link from "next/link";
import { ShellPage } from "@/components/ShellPage";
import { prisma } from "@/lib/db";
import { requireTradingContext } from "@/lib/auth/require";
import { canEditRecords } from "@/lib/trading/permissions";

export default async function PartiesPage() {
  const ctx = await requireTradingContext();
  const canEdit = canEditRecords(ctx);

  const parties = await prisma.party.findMany({
    orderBy: [{ updatedAt: "desc" }, { name: "asc" }],
    include: {
      createdBy: { select: { name: true, email: true } },
      _count: { select: { supplies: true, customers: true } },
    },
  });

  return (
    <ShellPage
      title="联络人"
      description="Party 联络名单（不区分供货商／中介人）。所有变更写入更新日志。"
    >
      <div className="party-toolbar">
        <p className="party-toolbar__meta">
          共 {parties.length} 笔
          {!canEdit ? " · 唯读" : ""}
        </p>
        {canEdit ? (
          <Link href="/parties/new" className="btn-primary">
            ＋ 建立联络人
          </Link>
        ) : null}
      </div>

      {parties.length === 0 ? (
        <p className="muted">尚无联络人。请先建立一笔。</p>
      ) : (
        <ul className="party-list">
          {parties.map((party) => {
            const creator =
              party.createdBy.name?.trim() || party.createdBy.email;
            return (
              <li key={party.id}>
                <Link href={`/parties/${party.id}`} className="party-card">
                  <div className="party-card__row">
                    <span className="party-card__name">
                      <span className="record-code">{party.recordCode}</span>
                      {party.name}
                    </span>
                  </div>
                  <div className="party-card__meta">
                    {[party.contactName, party.contactPhone, party.contactEmail]
                      .filter(Boolean)
                      .join(" · ") || "无联络资讯"}
                  </div>
                  {party.remarks ? (
                    <div className="party-card__remarks">{party.remarks}</div>
                  ) : null}
                  <div className="party-card__sub">
                    建立者 {creator} · 货源 {party._count.supplies} · 客源{" "}
                    {party._count.customers}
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
