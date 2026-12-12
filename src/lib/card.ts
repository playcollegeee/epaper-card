// 名片內容的資料格式與檢查（網頁表單、預覽 API、裝置 API 共用）

export type CardData = {
  name: string; // 姓名
  title: string; // 職稱
  org: string; // 公司、品牌或單位
  phone: string; // 電話（選填）
  email: string; // Email（選填）
  line: string; // QR code 內容：LINE ID 或任何網址（空白就不放）
};

export const FIELDS = ["name", "title", "org", "phone", "email", "line"] as const;

export const LIMITS: Record<keyof CardData, number> = {
  name: 10,
  title: 20,
  org: 24,
  phone: 20,
  email: 40,
  line: 120,
};

// 示範資料（虛構人物，不放任何真實品牌）
export const DEMO_CARD: CardData = {
  name: "林雨晴",
  title: "品牌設計師",
  org: "晴光設計工作室",
  phone: "0912-345-678",
  email: "hello@example.com",
  line: "https://example.com",
};

/** 從網址參數讀名片內容；超過長度就截斷，去掉控制字元 */
export function cardFromParams(p: URLSearchParams): CardData {
  const get = (k: keyof CardData) =>
    (p.get(k) ?? "")
      .replace(/[\u0000-\u001f\u007f]/g, "")
      .trim()
      .slice(0, LIMITS[k]);
  return Object.fromEntries(FIELDS.map((k) => [k, get(k)])) as CardData;
}

/** QR 欄位：填網址就直接用，填 LINE ID 就組成加好友網址 */
export function lineUrl(line: string): string {
  if (!line) return "";
  if (/^https?:\/\//i.test(line)) return line;
  return `https://line.me/ti/p/~${line.replace(/^[@~]/, "")}`;
}

/** QR 旁邊的說明文字：LINE 網址只留 ID，一般網址去掉 https://，太長就截短 */
export function lineLabel(line: string, max = 20): string {
  if (!line) return "";
  let s = line;
  const m = line.match(/line\.me\/(?:ti\/p|R\/ti\/p)\/~?([^/?#]+)/i);
  if (m) {
    try {
      s = decodeURIComponent(m[1]);
    } catch {
      s = m[1];
    }
  }
  else if (/^https?:\/\//i.test(line)) s = line.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "");
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

/** QR 的種類：填 LINE ID 或 line.me 網址算 LINE，其他網址算網站 */
export function qrKind(line: string): "LINE" | "網站" | "" {
  if (!line) return "";
  if (!/^https?:\/\//i.test(line) || /line\.me\//i.test(line)) return "LINE";
  return "網站";
}
