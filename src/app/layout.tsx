import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "電子紙名片",
  description: "六色電子紙名片：網頁編輯、按鍵更新",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="zh-Hant-TW">
      <body>{children}</body>
    </html>
  );
}
