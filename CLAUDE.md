# 電子紙名片網站：給 Claude 的專案說明

## 語言
一律繁體中文（台灣用語）：畫面文字、程式註解、commit 訊息、PR。標點用全形。

## 定位
- 電子名片要「當商品賣」（2026-12-11 使用者決定），使用者是不懂技術的買家：不能要求他們傳檔、燒錄或用序列埠。
- 跟玩學院官網（playcollegeee/website，公開）分開：本程式庫私人、資料庫另開 Supabase 專案，客戶資料不和學生資料混在一起。
- 不可使用柯達商標、SlideTag 名稱或仿 Kodachrome 外框。

## 技術
- Next.js 16（App Router）＋ TypeScript，純 CSS，沒有 Tailwind；動畫尊重 prefers-reduced-motion
- 畫面由伺服器產生：`src/lib/render.tsx`（next/og 排版、Google Fonts 子集中文字型、QR 每格整數像素純黑白）→ `src/lib/epd.ts`（18 色實測調色盤、最接近色、4bpp 打包，高半字節＝偶數 x）
- 面板：1.54 吋 240×240，一張 28,800 bytes；色碼 0 黑 1 白 2 黃 3 紅 5 藍 6 綠；調色盤與 `D:\dev\epaper\epd154_colortest\epd154_palette.py` 同步，改一邊要改另一邊
- 裝置 API `GET /api/epd/<序號>`：回 ETag，裝置帶 If-None-Match，沒變回 304（裝置就不刷新、省電）
- 伺服器地區 bom1（跟 Supabase 同區）
- 金鑰不寫進程式；由使用者自己貼到 Vercel 環境變數

## 上線流程（沿用官網規則）
做好後問一次「要不要上線」，附預覽截圖（電腦版、手機版）；使用者同意後才合併、部署。改 DNS 前一定先問。
