// 名片內容的資料格式與檢查（網頁表單、預覽 API、裝置 API 共用）

export type CardData = {
  org: string; // 單位，例：玩學院 Play Collegeee
  name: string; // 姓名
  title: string; // 職稱
  line: string; // LINE ID 或加好友網址（產生 QR code；空白就不放）
};

export const LIMITS: Record<keyof CardData, number> = {
  org: 24,
  name: 8,
  title: 16,
  line: 80,
};

export const DEMO_CARD: CardData = {
  org: "玩學院 Play Collegeee",
  name: "王小明",
  title: "STEAM 課程老師",
  line: "playcollegeee",
};

/** 從網址參數讀名片內容；超過長度就截斷，去掉控制字元 */
export function cardFromParams(p: URLSearchParams): CardData {
  const get = (k: keyof CardData) =>
    (p.get(k) ?? "")
      .replace(/[\u0000-\u001f\u007f]/g, "")
      .trim()
      .slice(0, LIMITS[k]);
  return { org: get("org"), name: get("name"), title: get("title"), line: get("line") };
}

/** LINE 欄位：填網址就直接用，填 ID 就組成加好友網址 */
export function lineUrl(line: string): string {
  if (!line) return "";
  if (/^https?:\/\//i.test(line)) return line;
  return `https://line.me/ti/p/~${line.replace(/^[@~]/, "")}`;
}

/** 名片上顯示的 LINE 文字：網址只留 ID 那段，太長就截短，避免擠到 QR code */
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
  else if (/^https?:\/\//i.test(line)) s = line.replace(/^https?:\/\//i, "");
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}
