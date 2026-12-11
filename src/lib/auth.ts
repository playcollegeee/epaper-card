/**
 * 暫時的金鑰驗證（帳號系統完成前使用）
 *
 *   EPD_DEVICE_KEY  裝置下載畫面用，燒進韌體（之後改成每台裝置各自的金鑰）
 *   EPD_ADMIN_KEY   名片編輯頁上傳用，由管理者在網頁輸入（之後改成登入帳號）
 */
import { timingSafeEqual } from "node:crypto";

function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function checkBearer(req: Request, envName: "EPD_DEVICE_KEY" | "EPD_ADMIN_KEY"): boolean {
  const expected = process.env[envName];
  if (!expected) return false;
  const got = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  return got.length > 0 && safeEqual(got, expected);
}
