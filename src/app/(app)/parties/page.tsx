import Link from "next/link";
import { IncludeDisabledToggle } from "@/components/IncludeDisabledToggle";
import { ShellPage } from "@/components/ShellPage";
import { prisma } from "@/lib/db";
import { requireTradingContext } from "@/lib/auth/require";
import { canEditRecords } from "@/lib/trading/permissions";
import {
  INCLUDE_DISABLED_PARAM,
  parseIncludeDisabled,
  partyListWhere,
} from "@/lib/trading/partyDisabled";

export default async function PartiesPage({
  searchParams,
}: {
  searchParams: Promise<{ includeDisabled?: string }>;
}) {
  const ctx = await requireTradingContext();
  const canEdit = canEditRecords(ctx);
  const sp = await searchParams;
  const includeDisabled = parseIncludeDisabled(
    sp.includeDisabled ?? sp[INCLUDE_DISABLED_PARAM],
  );

  const [parties, hiddenCount] = await Promise.all([
    prisma.party.findMany({
      where: partyListWhere(includeDisabled),
      orderBy: [{ updatedAt: "desc" }, { name: "asc" }],
      include: {
        createdBy: { select: { name: true, email: true } },
        _count: { select: { supplies: true, customers: true } },
      },
    }),
    includeDisabled
      ? Promise.resolve(0)
      : prisma.party.count({ where: { isDisabled: true } }),
  ]);

  return (
    <ShellPage
      title="联络人"
      description="Party 联络名单（不区分供货商／中介人）。停用者默认隐藏；搜索仍可找到。所有变更写入更新日志。"
    >
      <div className="party-toolbar">
        <div className="party-toolbar__row">
          <p className="party-toolbar__meta">
            共 {parties.length} 笔
            {!includeDisabled && hiddenCount > 0
              ? ` · 已隐藏停用 ${hiddenCount}`
              : ""}
            {!canEdit ? " · 唯读" : ""}
          </p>
          <IncludeDisabledToggle includeDisabled={includeDisabled} />
        </div>
        {canEdit ? (
          <Link href="/parties/new" className="btn-primary">
            ＋ 建立联络人
          </Link>
        ) : null}
      </div>

      {parties.length === 0 ? (
        <p className="muted">
          {includeDisabled
            ? "尚无联络人。请先建立一笔。"
            : hiddenCount > 0
              ? "目前仅有停用联络人。打开「含停用」可查看。"
              : "尚无联络人。请先建立一笔。"}
        </p>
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
                    {party.isDisabled ? (
                      <span className="party-card__role">停用</span>
                    ) : null}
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
