"use client";

import { useActionState } from "react";
import { loginAction, type AuthActionState } from "@/app/actions/auth";
import { APP_VERSION } from "@/lib/appVersion";

const initial: AuthActionState = {};

export default function LoginPage() {
  const [state, formAction, pending] = useActionState(loginAction, initial);

  return (
    <main
      style={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        background: "linear-gradient(160deg, #eef2f7 0%, #f8fafc 55%, #e8edf5 100%)",
        padding: "1.5rem",
        position: "relative",
      }}
    >
      <form
        action={formAction}
        style={{
          width: "100%",
          maxWidth: 380,
          padding: "1.5rem",
          background: "#fff",
          border: "1px solid #d8dde5",
          borderRadius: 8,
          display: "grid",
          gap: "0.75rem",
        }}
      >
        <div>
          <h1 style={{ margin: 0, fontSize: "1.35rem" }}>VH systems</h1>
        </div>
        <label style={{ display: "grid", gap: 4 }}>
          <span>邮箱</span>
          <input
            name="email"
            type="email"
            autoComplete="username"
            required
            style={{ padding: "0.7rem 0.75rem", minHeight: "2.75rem", borderRadius: 10, border: "1px solid #c5ccd8" }}
          />
        </label>
        <label style={{ display: "grid", gap: 4 }}>
          <span>密码</span>
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            required
            style={{ padding: "0.7rem 0.75rem", minHeight: "2.75rem", borderRadius: 10, border: "1px solid #c5ccd8" }}
          />
        </label>
        {state.error ? (
          <p style={{ color: "#b42318", margin: 0, fontSize: "0.9rem" }}>{state.error}</p>
        ) : null}
        <button
          type="submit"
          disabled={pending}
          style={{
            padding: "0.75rem",
            minHeight: "2.85rem",
            cursor: "pointer",
            border: "none",
            borderRadius: 10,
            background: "#1a1f2c",
            color: "#fff",
            fontWeight: 600,
          }}
        >
          {pending ? "登录中…" : "登录"}
        </button>
      </form>
      <p
        aria-label="应用版本"
        style={{
          position: "fixed",
          left: "1rem",
          bottom: "1rem",
          margin: 0,
          fontSize: "0.75rem",
          color: "#8b93a1",
          letterSpacing: "0.02em",
          userSelect: "none",
        }}
      >
        v{APP_VERSION}
      </p>
    </main>
  );
}
