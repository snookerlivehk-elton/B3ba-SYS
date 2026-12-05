import Link from "next/link";
import { notFound } from "next/navigation";
import { ShellPage } from "@/components/ShellPage";
import { UserEditForm } from "@/components/settings/UserEditForm";
import { requireSettingsContext } from "@/lib/auth/require";
import { prisma } from "@/lib/db";
import { roleLabel } from "@/lib/trading/permissions";

export default async function EditUserPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireSettingsContext();
  const { id } = await params;

  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) notFound();

  return (
    <ShellPage
      title={user.name?.trim() || user.email}
      description={`${roleLabel(user.role)} · 编辑资料／canEdit／重设密码`}
    >
      <Link href="/settings/users" className="party-back">
        ← 返回使用者
      </Link>
      <UserEditForm user={user} />
    </ShellPage>
  );
}
