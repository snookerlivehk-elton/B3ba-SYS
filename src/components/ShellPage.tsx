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
    <main style={{ padding: "1.5rem 1.25rem", maxWidth: 960, margin: "0 auto" }}>
      <h1 style={{ fontSize: "1.5rem", margin: "0 0 0.35rem" }}>{title}</h1>
      {description ? (
        <p style={{ color: "#5a6475", marginTop: 0 }}>{description}</p>
      ) : null}
      <div
        style={{
          marginTop: "1rem",
          padding: "1rem",
          border: "1px dashed #c5ccd8",
          borderRadius: 6,
          background: "#fcfcfd",
        }}
      >
        {children ?? (
          <p style={{ margin: 0, color: "#6b7280" }}>
            Phase 0 最小壳：完整 CRUD / 匹配 / 合约 UI 后续迭代。
          </p>
        )}
      </div>
    </main>
  );
}
