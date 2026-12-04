import type { ReactNode } from "react";

export function ShellPage({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <main className="shell-page">
      <h1 className="shell-page__title">{title}</h1>
      {description ? <p className="shell-page__desc">{description}</p> : null}
      <div className="shell-page__body">
        {children ?? (
          <p className="muted">Phase 0 最小壳：完整 CRUD / 匹配 / 合约 UI 后续迭代。</p>
        )}
      </div>
    </main>
  );
}
