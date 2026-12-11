/**
 * 名片畫面儲存：Supabase Storage（私有 bucket「epd-frames」，物件名稱 <deviceId>.bin）
 *
 * 需要的環境變數（只放在 Vercel，不要寫進程式）：
 *   SUPABASE_URL                 例：https://xxxx.supabase.co
 *   SUPABASE_SERVICE_ROLE_KEY    伺服器專用金鑰，不可外流到瀏覽器
 */
import { createHash } from "node:crypto";

const BUCKET = "epd-frames";

function cfg() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return { url: url.replace(/\/$/, ""), key };
}

export const storeReady = () => cfg() !== null;

/** 裝置 ID：英數、底線、連字號，3～40 字 */
export const isDeviceId = (id: string) => /^[A-Za-z0-9_-]{3,40}$/.test(id);

export const frameEtag = (frame: Uint8Array) => `"${createHash("sha256").update(frame).digest("hex").slice(0, 16)}"`;

export async function saveFrame(deviceId: string, frame: Uint8Array): Promise<void> {
  const c = cfg();
  if (!c) throw new Error("儲存空間尚未設定（缺 SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY）");
  const res = await fetch(`${c.url}/storage/v1/object/${BUCKET}/${deviceId}.bin`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${c.key}`,
      apikey: c.key,
      "Content-Type": "application/octet-stream",
      "x-upsert": "true",
    },
    body: Buffer.from(frame),
  });
  if (!res.ok) throw new Error(`儲存失敗：${res.status} ${await res.text()}`);
}

export async function loadFrame(deviceId: string): Promise<Uint8Array | null> {
  const c = cfg();
  if (!c) throw new Error("儲存空間尚未設定");
  const res = await fetch(`${c.url}/storage/v1/object/${BUCKET}/${deviceId}.bin`, {
    headers: { Authorization: `Bearer ${c.key}`, apikey: c.key },
    cache: "no-store",
  });
  if (res.status === 404 || res.status === 400) return null;
  if (!res.ok) throw new Error(`讀取失敗：${res.status}`);
  return new Uint8Array(await res.arrayBuffer());
}
