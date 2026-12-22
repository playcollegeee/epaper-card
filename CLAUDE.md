# 電子紙名片網站：給 Claude 的專案說明

## 語言
一律繁體中文（台灣用語）：畫面文字、程式註解、commit 訊息、PR。標點用全形。

## 定位
- 電子名片要「當商品賣」（2026-12-11 使用者決定），使用者是不懂技術的買家：不能要求他們傳檔、燒錄或用序列埠。
- 跟玩學院官網（playcollegeee/website）分開：資料庫另開 Supabase 專案 epaper-card（東京），客戶資料不和學生資料混在一起。
- 本程式庫目前**公開**（Vercel 免費版不能部署組織私人庫）；玩學院招生時升級 Vercel 付費後改回私人。公開期間不要放客戶資料、價格或未公開規劃。
- 不可使用柯達商標、SlideTag 名稱或仿 Kodachrome 外框。

## 技術
- Next.js 16（App Router）＋ TypeScript，純 CSS，沒有 Tailwind；動畫尊重 prefers-reduced-motion
- 網站風格「紙與墨」（2026-12-12 使用者選定）：電子紙灰白底 #DCD9D1、霞鶩文楷標題＋思源黑體內文（next/font 自架，CSP 只允許本站字型）、只用一點紅 #A8302A；變數在 `src/app/globals.css`。名片外框與刷新動畫在 `src/app/RefreshCard.tsx`
- 畫面由伺服器產生：`src/lib/render.tsx`（next/og 排版、Google Fonts 子集中文字型、QR 每格整數像素純黑白）→ `src/lib/epd.ts`（18 色實測調色盤、最接近色、4bpp 打包，高半字節＝偶數 x）
- 版型（`src/lib/panels.ts` TEMPLATES）：通用商品版，不放玩學院元素。3.7 吋共 33 種：質感款 11、特殊款 16、基本款 6（直式 p-*、橫式 l-*，參考 Vistaprint 名片趨勢與 PRO360 範例），主題色 ACCENTS 5 種（只用面板純色）；橫式先畫 720×480 再順時針轉 90 度（方向待實機確認）
- 質感款版型（2026-12-22，11 種）：插畫在 `src/lib/art.ts`（程式畫、固定亂數種子），`src/lib/ink.ts` 把每層單一墨色用藍噪點轉成網點，只輸出面板純色；文字與 QR 在 `src/lib/studio.tsx`（思源宋體、霞鶩文楷、思源黑體特粗，英數配 EB Garamond／Jost／Barlow）。新增版型要用長公司名、純英文名、缺欄位、5 種主題色測過，QR 要能掃
- 特殊款（2026-12-22 使用者把「魔法陣」改名並要求同概念多做）：QR 是畫面主角，只放姓名、職稱、公司，每個主題配色固定、不隨主題色改變。`src/lib/special.tsx` 有星象盤、電路晶片、節氣輪、玫瑰窗、齒輪（直橫都有）、塔羅牌（直式）、藏寶圖（橫式）；輸出前用 `snap()` 把像素歸到該款的顏色
- 特殊款的魔法陣（`src/lib/magic.tsx`，2026-12-14 使用者定案兩種配色，直式橫式都要）：米色版＝灰綠底黑線；灰色版＝灰底白線暖黃點綴。QR 在陣心
- 使用者已刪除的版型，不要加回來（2026-12-22）：巨字、大色塊、經典置中、字首徽章、左右分欄、黑底、藍圖
- 名片欄位：姓名、職稱、公司、電話、Email、QR 連結（LINE ID 或任何網址）；示範資料是虛構人物
- 面板（`src/lib/panels.ts`）：預設 3.7 吋 480×720 直式，一張 172,800 bytes，伺服器先轉 180 度，裝置照順序邊下載邊送面板；另支援 1.54 吋 240×240（28,800 bytes）。色碼 0 黑 1 白 2 黃 3 紅 5 藍 6 綠；調色盤與 `D:\dev\epaper\epd154_colortest\epd154_palette.py` 同步，改一邊要改另一邊。3.7 吋還沒拍色卡，暫用 1.54 吋調色盤
- 裝置 API `GET /api/epd/<序號>`：回 ETag，裝置帶 If-None-Match，沒變回 304（裝置就不刷新、省電）
- 伺服器地區 hnd1 東京（跟 Supabase epaper-card 同區）
- 發布：`PUT /api/cards/<序號>`（Bearer EPD_ADMIN_KEY，暫時做法）→ 存 Supabase Storage 私有 bucket `epd-frames`；裝置下載需 Bearer EPD_DEVICE_KEY（demo 免）
- 金鑰不寫進程式；由使用者自己貼到 Vercel 環境變數

## 上線流程（沿用官網規則）
做好後問一次「要不要上線」，附預覽截圖（電腦版、手機版）；使用者同意後才合併、部署。改 DNS 前一定先問。
