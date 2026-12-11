// 名片內容的資料格式與檢查（網頁表單、預覽 API、裝置 API 共用）

export type CardData = {
  org: string; // 單位，例：玩學院 Play Collegeee
  name: string; // 姓名
  title: string; // 職稱
  line: string; // LINE ID（產生 QR code；空白就不放）
};

export const LIMITS: Record<keyof CardData, number> = {
  org: 24,
  name: 8,
  title: 16,
  line: 40,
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
