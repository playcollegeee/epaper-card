import type { Metadata } from "next";
import { LXGW_WenKai_TC, Noto_Sans_TC } from "next/font/google";
import Link from "next/link";
import "./globals.css";

// 字型在編譯時下載到自己網站（CSP 只允許本站字型）
const hand = LXGW_WenKai_TC({ weight: ["400", "700"], subsets: ["latin"], preload: false, variable: "--hand", display: "swap" });
const sans = Noto_Sans_TC({ weight: ["400", "500", "700", "900"], subsets: ["latin"], preload: false, variable: "--sans", display: "swap" });

export const metadata: Metadata = {
  title: "電子紙名片",
  description: "在網頁上編輯名片，按一下按鍵，電子紙名片就換成新內容。換好之後不用電，畫面一直留著。",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-Hant-TW" className={`${hand.variable} ${sans.variable}`}>
      <body>
        <div className="wrap">
          <nav className="nav" aria-label="主要">
            <Link className="mark" href="/">
              <i aria-hidden />
              電子紙名片
            </Link>
            <div className="links">
              <Link href="/#how">怎麼用</Link>
              <Link href="/#styles">版型</Link>
              <Link href="/#faq">常見問題</Link>
            </div>
            <Link className="btn sm" href="/edit">
              開始編輯
            </Link>
          </nav>
          {children}
          <footer className="foot">
            <span>電子紙名片　六色電子紙</span>
            <span>畫面為模擬，實際顏色以卡片為準</span>
          </footer>
        </div>
      </body>
    </html>
  );
}
