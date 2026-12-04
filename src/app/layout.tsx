import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "B3ba-SYS",
  description: "GPU / AI 服务器设备货源与客源管理撮合平台",
};

export default function DocumentLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body style={{ margin: 0, fontFamily: "ui-sans-serif, system-ui, sans-serif" }}>
        {children}
      </body>
    </html>
  );
}
