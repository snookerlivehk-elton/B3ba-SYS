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
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "1rem",
          marginBottom: "1rem",
        }}
      >
        <p style={{ margin: 0, color: "#5a6475" }}>
          共 {parties.length} 笔
          {!canEdit ? " · 唯读" : ""}
        </p>
        {canEdit ? (
          <Link
            href="/parties/new"
            style={{
              display: "inline-block",
              padding: "0.4rem 0.75rem",
              background: "#1a1f2c",
              color: "#fff",
              textDecoration: "none",
              borderRadius: 4,
              fontSize: "0.9rem",
            }}
          >
            ＋ 建立联络人
          </Link>
        ) : null}
      </div>

      {parties.length === 0 ? (
        <p style={{ margin: 0, color: "#6b7280" }}>尚无联络人。请先建立一笔 Party。</p>
      ) : (
        <ul
          style={{
            listStyle: "none",
            margin: 0,
            padding: 0,
            display: "grid",
            gap: "0.75rem",
          }}
        >
          {parties.map((party) => {
            const creator =
              party.createdBy.name?.trim() || party.createdBy.email;
            return (
              <li key={party.id}>
                <Link
                  href={`/parties/${party.id}`}
                  style={{
                    display: "block",
                    padding: "0.85rem 1rem",
                    border: "1px solid #d8dde5",
                    borderRadius: 6,
                    background: "#fff",
                    textDecoration: "none",
                    color: "inherit",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: "0.75rem",
                      alignItems: "baseline",
                    }}
                  >
                    <strong style={{ fontSize: "1.05rem" }}>{party.name}</strong>
                    <span
                      style={{
                        fontSize: "0.8rem",
                        color: "#374151",
                        background: "#eef1f6",
                        padding: "0.15rem 0.45rem",
                        borderRadius: 4,
                        whiteSpace: "nowrap",
                      }}
                    >
                      {PARTY_ROLE_LABELS[party.role]}
                    </span>
                  </div>
                  <div
                    style={{
                      marginTop: 6,
                      fontSize: "0.875rem",
                      color: "#5a6475",
                    }}
                  >
                    {[party.contactName, party.contactPhone, party.contactEmail]
                      .filter(Boolean)
                      .join(" · ") || "无联络资讯"}
                  </div>
                  <div
                    style={{
                      marginTop: 4,
                      fontSize: "0.8rem",
                      color: "#6b7280",
                    }}
                  >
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
