import Link from "next/link";
import { ShellPage } from "@/components/ShellPage";
import { requireSettingsContext } from "@/lib/auth/require";
import { prisma } from "@/lib/db";
import { roleLabel } from "@/lib/trading/permissions";

export default async function SettingsUsersPage() {
  await requireSettingsContext();

  const users = await prisma.user.findMany({
    orderBy: [{ role: "asc" }, { email: "asc" }],
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      canEdit: true,
      isActive: true,
    },
  });

  const editableCount = users.filter((u) => u.canEdit).length;

  return (
    <ShellPage
      title="使用者"
      description="仅 SYS_ADMIN：帐号、角色、canEdit 与启用状态。"
    >
      <Link href="/settings" className="party-back">
        ← 返回设定
      </Link>

      <p className="party-toolbar__meta" style={{ marginBottom: "0.85rem" }}>
        使用者 {users.length}（可编辑 {editableCount}）
      </p>

      <div className="party-toolbar">
        <h2 className="party-section__title" style={{ margin: 0 }}>
          名单
        </h2>
        <Link href="/settings/users/new" className="btn-primary btn-primary--inline">
          ＋ 建立使用者
        </Link>
      </div>

      {users.length === 0 ? (
        <p className="muted">尚无使用者。</p>
      ) : (
        <ul className="party-list">
          {users.map((user) => (
            <li key={user.id}>
              <Link href={`/settings/users/${user.id}`} className="party-card">
                <div className="party-card__row">
                  <span className="party-card__name">
                    {user.name?.trim() || user.email}
                  </span>
                  <span className="party-card__role">{roleLabel(user.role)}</span>
                </div>
                <div className="party-card__meta">{user.email}</div>
                <div className="party-card__sub">
                  {[
                    user.canEdit ? "可编辑" : "唯读",
                    user.isActive ? "启用" : "停用",
                  ].join(" · ")}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </ShellPage>
  );
}
