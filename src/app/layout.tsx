import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "電子紙名片",
  description: "在網頁上編輯名片，按一下按鍵，電子紙名片就換成新內容。",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-Hant">
      <body>{children}</body>
    </html>
  );
}
