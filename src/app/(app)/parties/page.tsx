import Link from "next/link";
import { ShellPage } from "@/components/ShellPage";
import { prisma } from "@/lib/db";
import { requireTradingContext } from "@/lib/auth/require";
import { canEditRecords } from "@/lib/trading/permissions";
import { PARTY_ROLE_LABELS } from "@/lib/trading/statusLabels";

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
      title="供货商·中介人"
      description="Party 名单。建立时选角色：供货商｜中介人。所有变更写入更新日志。"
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
        <p className="muted">尚无联络人。请先建立一笔 Party。</p>
      ) : (
        <ul className="party-list">
          {parties.map((party) => {
            const creator =
              party.createdBy.name?.trim() || party.createdBy.email;
            return (
              <li key={party.id}>
                <Link href={`/parties/${party.id}`} className="party-card">
                  <div className="party-card__row">
                    <span className="party-card__name">{party.name}</span>
                    <span className="party-card__role">
                      {PARTY_ROLE_LABELS[party.role]}
                    </span>
                  </div>
                  <div className="party-card__meta">
                    {[party.contactName, party.contactPhone, party.contactEmail]
                      .filter(Boolean)
                      .join(" · ") || "无联络资讯"}
                  </div>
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
