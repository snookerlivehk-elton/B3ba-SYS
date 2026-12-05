import Link from "next/link";
import { ShellPage } from "@/components/ShellPage";
import { AiModelSettingsForm } from "@/components/settings/AiModelSettingsForm";
import { CurrencyAddForm } from "@/components/settings/CurrencyAddForm";
import {
  OPENROUTER_DEEPSEEK_CHAT,
  OPENROUTER_DEEPSEEK_VISION,
} from "@/lib/ai/models";
import { describeConfiguredAiModels } from "@/lib/ai/modelConfig";
import { requireSettingsContext } from "@/lib/auth/require";
import { prisma } from "@/lib/db";
import { roleLabel } from "@/lib/trading/permissions";
import { DEFAULT_CURRENCY_CODE } from "@/lib/trading/settingsCurrency";
import { openRouterKeyConfigured } from "@/lib/trading/settingsAiModels";

export default async function SettingsPage() {
  await requireSettingsContext();

  const [users, currencies, tradeTerms, specCategoryCount, aiModels] =
    await Promise.all([
      prisma.user.findMany({
        orderBy: [{ role: "asc" }, { email: "asc" }],
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          canEdit: true,
          isActive: true,
          createdAt: true,
        },
      }),
      prisma.currencyDict.findMany({
        where: { isActive: true },
        orderBy: [{ sortOrder: "asc" }, { code: "asc" }],
      }),
      prisma.tradeTermDict.findMany({
        where: { isActive: true },
        orderBy: [{ sortOrder: "asc" }, { code: "asc" }],
      }),
      prisma.specCategory.count(),
      describeConfiguredAiModels(),
    ]);

  const editableCount = users.filter((u) => u.canEdit).length;
  const keyConfigured = openRouterKeyConfigured();

  return (
    <ShellPage
      title="设定"
      description="仅 SYS_ADMIN：使用者／canEdit、币种、字典与 AI 模型槽。一般使用者无法进入系统设定。"
    >
      <p className="party-toolbar__meta" style={{ marginBottom: "0.85rem" }}>
        使用者 {users.length}（可编辑 {editableCount}）· 币种 {currencies.length}
        · 贸易条款 {tradeTerms.length}
      </p>

      <section className="party-section">
        <div className="party-toolbar">
          <h2 className="party-section__title" style={{ margin: 0 }}>
            使用者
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
      </section>

      <section className="party-section">
        <h2 className="party-section__title">OpenRouter 模型</h2>
        <AiModelSettingsForm
          text={aiModels.text}
          vision={aiModels.vision}
          keyConfigured={keyConfigured}
          defaults={{
            text: OPENROUTER_DEEPSEEK_CHAT,
            vision: OPENROUTER_DEEPSEEK_VISION,
          }}
        />
      </section>

      <section className="party-section">
        <h2 className="party-section__title">币种字典</h2>
        <p className="muted" style={{ marginBottom: "0.75rem" }}>
          默认 {DEFAULT_CURRENCY_CODE}。可新增代码（如 HKD／USD／USDT）。
        </p>
        <ul className="settings-dict-list">
          {currencies.map((c) => (
            <li key={c.id} className="settings-dict-item">
              <strong>{c.code}</strong>
              <span>
                {c.labelZh}
                {c.labelEn ? ` · ${c.labelEn}` : ""}
                {c.code === DEFAULT_CURRENCY_CODE ? " · 默认" : ""}
              </span>
            </li>
          ))}
        </ul>
        <CurrencyAddForm />
      </section>

      <section className="party-section">
        <h2 className="party-section__title">贸易条款字典</h2>
        <p className="muted" style={{ marginBottom: "0.75rem" }}>
          只读壳（schema 已有 TradeTermDict；编辑 UI 后续）。
        </p>
        {tradeTerms.length === 0 ? (
          <p className="muted">尚无条款（请跑 seed）。</p>
        ) : (
          <ul className="settings-dict-list">
            {tradeTerms.map((t) => (
              <li key={t.id} className="settings-dict-item">
                <strong>{t.code}</strong>
                <span>
                  {t.labelZh}
                  {t.labelEn ? ` · ${t.labelEn}` : ""}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="party-section">
        <h2 className="party-section__title">规格分类（SpecCategory）</h2>
        <p className="muted">
          Schema stub：目前 {specCategoryCount} 笔分类。属性字典编辑后续迭代。
        </p>
      </section>
    </ShellPage>
  );
}
