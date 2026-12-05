import Link from "next/link";
import { ShellPage } from "@/components/ShellPage";
import { requireTradingContext } from "@/lib/auth/require";
import { canManageSettings } from "@/lib/trading/permissions";
import { settingsCategoriesFor } from "@/lib/trading/settingsCategories";

export default async function SettingsHubPage() {
  const ctx = await requireTradingContext();
  const categories = settingsCategoriesFor(ctx);
  const isAdmin = canManageSettings(ctx);

  return (
    <ShellPage
      title="设定"
      description={
        isAdmin
          ? "选择设定分类进入对应页面。系统设定（使用者／字典／模型）仅 SYS_ADMIN。"
          : "管理文件生成范本。系统设定（使用者／字典／模型）仅系统管理员可见。"
      }
    >
      <nav className="settings-hub" aria-label="设定分类">
        <ul className="settings-hub__list">
          {categories.map((cat) => (
            <li key={cat.id} className="settings-hub__item">
              <Link href={cat.href} className="settings-hub__btn">
                <span className="settings-hub__btn-text">
                  <span className="settings-hub__btn-title">{cat.title}</span>
                  <span className="settings-hub__btn-desc">{cat.description}</span>
                </span>
                <span className="settings-hub__btn-chevron" aria-hidden="true">
                  ›
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </ShellPage>
  );
}
