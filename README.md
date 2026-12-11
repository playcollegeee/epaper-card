# 電子紙名片（epaper-card）

六色電子紙名片的雲端服務：使用者在網頁編輯名片，裝置按鍵後連 Wi-Fi 下載畫面、刷新、睡覺。

- 網址：https://card.playcollegeee.com（編輯頁 `/editor`）
- 技術：Next.js（App Router）＋ Vercel ＋ Supabase Storage
- 面板：1.54 吋 240×240 六色（IST7513），一張圖 28,800 bytes

## 運作方式

1. `/editor` 在瀏覽器排版 240×240（中文字、照片、QR code），用 18 色實測調色盤轉色。
   - 照片：Floyd–Steinberg 誤差擴散
   - 文字、QR code：不抖色，直接取最近色，邊緣才銳利
2. 按「發布」→ `PUT /api/cards/<deviceId>` 存到 Supabase Storage。
3. 裝置 `GET /api/epd/<deviceId>` 下載，帶 `If-None-Match` 時畫面沒變會回 304，裝置可直接睡覺。

轉色程式 `src/lib/epd/palette.ts` 移植自 `epd154_palette.py`，同一張圖輸出逐 byte 相同。

## 裝置 API

```
GET /api/epd/<deviceId>
Authorization: Bearer <EPD_DEVICE_KEY>
If-None-Match: <上次的 ETag>      （選填）

200  application/octet-stream，28,800 bytes，ETag 標頭
304  畫面沒變
401  金鑰錯誤   404  還沒發布過   503  儲存空間未設定
```

資料格式：每列 240 像素，兩像素一個 byte（左像素在高 4 bits），色碼 0 黑、1 白、2 黃、3 紅、5 藍、6 綠，第 0 列在最上面，不翻轉。

## 環境變數

見 `.env.example`。所有金鑰只放在 Vercel，不要提交到程式庫。

## 待辦

- 帳號系統（Supabase Auth），取代暫時的管理金鑰
- 每台裝置各自的金鑰與序號綁定
- 3.7 吋 480×720 版本
