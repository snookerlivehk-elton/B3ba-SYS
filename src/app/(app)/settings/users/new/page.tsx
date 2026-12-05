import Link from "next/link";
import { ShellPage } from "@/components/ShellPage";
import { UserCreateForm } from "@/components/settings/UserCreateForm";
import { requireSettingsContext } from "@/lib/auth/require";

export default async function NewUserPage() {
  await requireSettingsContext();

  return (
    <ShellPage title="建立使用者" description="设定角色、canEdit 与初始密码。">
      <Link href="/settings/users" className="party-back">
        ← 返回使用者
      </Link>
      <UserCreateForm />
    </ShellPage>
  );
}
