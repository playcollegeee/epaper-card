// 名片排版：用 next/og 把版面畫成 PNG，再交給 epd.ts 轉成面板格式
//   1.54 吋（240×240）：一種版型
//   3.7 吋：14 種版型（直式 480×720、橫式 720×480 各七種），可選主題色
// 參考 Vistaprint 2026 名片趨勢與 PRO360 名片範例，挑電子紙做得到的：細線留白、直書、字首徽章、藍圖格線、重複圖紋、撞色、魔法陣
// 設計原則：通用、任何行業都能用；大色塊和粗線只用面板純色（ACCENTS），小字一律黑或白

import { ImageResponse } from "next/og";
import type { ReactElement } from "react";
import QRCode from "qrcode";
import { lineLabel, lineUrl, qrKind, type CardData } from "./card";
import {
  ACCENTS,
  DEFAULT_ACCENT,
  DEFAULT_PANEL,
  DEFAULT_TEMPLATE,
  isLandscape,
  PANELS,
  type AccentId,
  type PanelId,
  type TemplateId,
} from "./epd";

// 中文字型：向 Google Fonts 取「只含用到的字」的子集，避免每次下載整套字型
const fontCache = new Map<string, ArrayBuffer>();
async function loadFont(text: string, weight: 400 | 700): Promise<ArrayBuffer> {
  const key = `${weight}:${text}`;
  const hit = fontCache.get(key);
  if (hit) return hit;
  const css = await (
    await fetch(
      `https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@${weight}&text=${encodeURIComponent(text)}`,
    )
  ).text();
  const url = css.match(/src: url\((.+?)\) format\('(opentype|truetype)'\)/)?.[1];
  if (!url) throw new Error("字型載入失敗");
  const buf = await (await fetch(url)).arrayBuffer();
  if (fontCache.size > 200) fontCache.clear();
  fontCache.set(key, buf);
  return buf;
}

/** QR code 畫成 SVG（每格整數像素、純黑白，電子紙上才掃得到） */
function qrSvg(text: string, maxPx: number): { svg: string; size: number } | null {
  if (!text) return null;
  const qr = QRCode.create(text, { errorCorrectionLevel: "L" });
  const n = qr.modules.size;
  const quiet = 2;
  const cell = Math.max(2, Math.floor(maxPx / (n + quiet * 2)));
  const size = cell * (n + quiet * 2);
  let rects = "";
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (qr.modules.get(y, x)) {
        rects += `<rect x="${(x + quiet) * cell}" y="${(y + quiet) * cell}" width="${cell}" height="${cell}"/>`;
      }
    }
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><g fill="#000">${rects}</g></svg>`;
  return { svg, size };
}

/** 姓名字級：字多就縮小，避免超出版面（中文字寬約等於字級，英數約 0.6 倍） */
function fitSize(text: string, maxWidth: number, base: number, spacing: number): number {
  let units = 0;
  for (const ch of text) units += /[\x00-\x7f]/.test(ch) ? 0.6 : 1;
  if (units === 0) return base;
  const n = [...text].length;
  return Math.max(12, Math.min(base, Math.floor((maxWidth - spacing * n) / units)));
}


type Theme = {
  accent: string; // 主題色（大色塊、粗線）
  onAccent: string; // 色塊上的字
  accentText: string; // 白底上的強調字（黃色太淡，改用黑）
};

function theme(id: AccentId): Theme {
  const accent = ACCENTS.find((a) => a.id === id)?.color ?? "#000000";
  return {
    accent,
    onAccent: id === "yellow" ? "#000000" : "#ffffff",
    accentText: id === "yellow" ? "#000000" : accent,
  };
}

type Parts = { card: CardData; t: Theme; label: string; kind: string; qrUrl: string };

const page = (w: number, h: number, extra: Record<string, string | number> = {}) => ({
  width: w,
  height: h,
  display: "flex",
  background: "#ffffff",
  color: "#000000",
  fontFamily: "NotoTC",
  ...extra,
});

function qrImg(text: string, maxPx: number) {
  const qr = qrSvg(text, maxPx);
  if (!qr) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`data:image/svg+xml;base64,${Buffer.from(qr.svg).toString("base64")}`}
      width={qr.size}
      height={qr.size}
      alt=""
    />
  );
}

/** 電話、Email 一行一個 */
function contacts(card: CardData, size: number, color = "#000000", align: "flex-start" | "center" = "flex-start") {
  const rows = [card.phone, card.email].filter(Boolean);
  if (!rows.length) return null;
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: align, fontSize: size, color, gap: 4 }}>
      {rows.map((r) => (
        <div key={r} style={{ display: "flex" }}>
          {r}
        </div>
      ))}
    </div>
  );
}

/** QR 下方的小字：「LINE｜id」或「網站｜example.com」 */
function qrCaption(p: Parts, size: number, color = "#000000") {
  if (!p.label) return null;
  return (
    <div style={{ display: "flex", fontSize: size, color, marginTop: 6 }}>
      <span style={{ fontWeight: 700, marginRight: 8 }}>{p.kind}</span>
      <span>{p.label}</span>
    </div>
  );
}

function qrBlock(p: Parts, px: number, color = "#000000") {
  if (!p.qrUrl) return null;
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
      {qrImg(p.qrUrl, px)}
      {qrCaption(p, 18, color)}
    </div>
  );
}

/** 1.54 吋：240×240，左資訊右 QR，底部主題色條 */
function layout154(p: Parts) {
  const { card, t } = p;
  return (
    <div style={page(240, 240, { flexDirection: "column" })}>
      <div style={{ display: "flex", flexDirection: "column", padding: "18px 14px 0 14px" }}>
        <div style={{ fontSize: fitSize(card.name, 212, 38, 2), fontWeight: 700, letterSpacing: 2 }}>{card.name}</div>
        <div style={{ fontSize: 16, marginTop: 2, color: t.accentText }}>{card.title}</div>
        <div style={{ fontSize: 13, marginTop: 4 }}>{card.org}</div>
      </div>
      <div style={{ display: "flex", flex: 1, alignItems: "flex-end", justifyContent: "space-between", padding: "0 10px 8px 14px" }}>
        <div style={{ display: "flex", flexDirection: "column", fontSize: 12, marginBottom: 4, maxWidth: 110 }}>
          {card.phone ? <div>{card.phone}</div> : null}
        </div>
        {qrImg(p.qrUrl, 108)}
      </div>
      <div style={{ display: "flex", height: 10, background: t.accent }} />
    </div>
  );
}

/** 直式・極簡：大量留白，主題色只出現在一條短線和職稱 */
function pMinimal(p: Parts) {
  const { card, t } = p;
  return (
    <div style={page(480, 720, { flexDirection: "column", padding: "56px 44px 44px 44px" })}>
      <div style={{ width: 64, height: 10, background: t.accent }} />
      <div style={{ fontSize: fitSize(card.name, 392, 88, 6), fontWeight: 700, marginTop: 36, letterSpacing: 6 }}>
        {card.name}
      </div>
      <div style={{ fontSize: 32, marginTop: 8, color: t.accentText }}>{card.title}</div>
      <div style={{ fontSize: 24, marginTop: 18 }}>{card.org}</div>
      <div style={{ display: "flex", flex: 1 }} />
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between" }}>
        <div style={{ display: "flex", flexDirection: "column", marginBottom: 8 }}>{contacts(card, 21)}</div>
        {qrBlock(p, 190)}
      </div>
    </div>
  );
}

/** 直式・大色塊：上半部主題色，姓名反白 */
function pBlock(p: Parts) {
  const { card, t } = p;
  return (
    <div style={page(480, 720, { flexDirection: "column" })}>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "flex-end",
          height: 320,
          background: t.accent,
          color: t.onAccent,
          padding: "0 44px 36px 44px",
        }}
      >
        <div style={{ fontSize: fitSize(card.name, 392, 88, 6), fontWeight: 700, letterSpacing: 6 }}>{card.name}</div>
        <div style={{ fontSize: 30, marginTop: 6 }}>{card.title}</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", flex: 1, padding: "32px 44px 40px 44px" }}>
        <div style={{ fontSize: 26, fontWeight: 700 }}>{card.org}</div>
        <div style={{ display: "flex", marginTop: 14 }}>{contacts(card, 21)}</div>
        <div style={{ display: "flex", flex: 1 }} />
        <div style={{ display: "flex", justifyContent: "flex-end" }}>{qrBlock(p, 170)}</div>
      </div>
    </div>
  );
}

/** 直式・經典置中：粗外框、全部置中 */
function pCenter(p: Parts) {
  const { card, t } = p;
  return (
    <div style={page(480, 720, { flexDirection: "column", alignItems: "center", padding: 18 })}>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          flex: 1,
          width: "100%",
          border: `6px solid ${t.accent === "#FFFF38" ? "#000000" : t.accent}`,
          padding: "52px 24px 32px 24px",
        }}
      >
        <div style={{ fontSize: 22, letterSpacing: 4, display: "flex" }}>{card.org}</div>
        <div style={{ fontSize: fitSize(card.name, 360, 80, 10), fontWeight: 700, marginTop: 28, letterSpacing: 10, display: "flex" }}>
          {card.name}
        </div>
        <div style={{ width: 90, height: 8, background: t.accent, marginTop: 18, display: "flex" }} />
        <div style={{ fontSize: 28, marginTop: 18, display: "flex" }}>{card.title}</div>
        <div style={{ display: "flex", flex: 1 }} />
        {qrBlock(p, 180)}
        <div style={{ display: "flex", marginTop: 16 }}>{contacts(card, 19, "#000000", "center")}</div>
      </div>
    </div>
  );
}

/** 直式・幾何：右上角大圓、左下小方塊，活潑但不雜 */
function pGeo(p: Parts) {
  const { card, t } = p;
  return (
    <div style={page(480, 720, { flexDirection: "column", position: "relative" })}>
      <div
        style={{
          position: "absolute",
          top: -140,
          right: -140,
          width: 380,
          height: 380,
          borderRadius: 190,
          background: t.accent,
          display: "flex",
        }}
      />
      <div style={{ position: "absolute", top: 210, right: 44, width: 44, height: 44, background: "#000000", display: "flex" }} />
      <div style={{ display: "flex", flexDirection: "column", padding: "270px 44px 44px 44px", flex: 1 }}>
        <div style={{ fontSize: fitSize(card.name, 392, 84, 6), fontWeight: 700, letterSpacing: 6 }}>{card.name}</div>
        <div style={{ fontSize: 30, marginTop: 6, color: t.accentText }}>{card.title}</div>
        <div style={{ fontSize: 23, marginTop: 14 }}>{card.org}</div>
        <div style={{ display: "flex", flex: 1 }} />
        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between" }}>
          <div style={{ display: "flex", marginBottom: 8 }}>{contacts(card, 20)}</div>
          {qrBlock(p, 160)}
        </div>
      </div>
    </div>
  );
}

/** 橫式・左右分欄：左邊主題色欄放姓名，右邊白底放聯絡資訊與 QR */
function lSplit(p: Parts) {
  const { card, t } = p;
  return (
    <div style={page(720, 480)}>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          width: 300,
          background: t.accent,
          color: t.onAccent,
          padding: "0 32px",
        }}
      >
        <div style={{ fontSize: fitSize(card.name, 236, 72, 4), fontWeight: 700, letterSpacing: 4 }}>{card.name}</div>
        <div style={{ fontSize: 26, marginTop: 10 }}>{card.title}</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", flex: 1, padding: "44px 36px 36px 36px" }}>
        <div style={{ fontSize: 26, fontWeight: 700 }}>{card.org}</div>
        <div style={{ display: "flex", marginTop: 14 }}>{contacts(card, 20)}</div>
        <div style={{ display: "flex", flex: 1 }} />
        <div style={{ display: "flex", justifyContent: "flex-end" }}>{qrBlock(p, 190)}</div>
      </div>
    </div>
  );
}

/** 橫式・雜誌大字：超大姓名＋主題色底線，下方一排聯絡資訊 */
function lEditorial(p: Parts) {
  const { card, t } = p;
  return (
    <div style={page(720, 480, { padding: "44px 40px 36px 48px" })}>
      <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
        <div style={{ fontSize: 22, letterSpacing: 2 }}>{card.org}</div>
        <div style={{ fontSize: fitSize(card.name, 400, 116, 8), fontWeight: 700, letterSpacing: 8, lineHeight: 1.1, marginTop: 10 }}>
          {card.name}
        </div>
        <div style={{ width: 120, height: 12, background: t.accent, marginTop: 14 }} />
        <div style={{ fontSize: 30, marginTop: 16 }}>{card.title}</div>
        <div style={{ display: "flex", flex: 1 }} />
        {contacts(card, 20)}
      </div>
      <div style={{ display: "flex", alignItems: "flex-end" }}>{qrBlock(p, 200)}</div>
    </div>
  );
}

/** 橫式・黑底：黑底白字，主題色做職稱與細節（主題色選黑時改用黃） */
function lDark(p: Parts) {
  const { card } = p;
  const pop = p.t.accent === "#000000" ? "#FFFF38" : p.t.accent;
  return (
    <div style={page(720, 480, { background: "#000000", color: "#ffffff", padding: "48px 40px 40px 48px" })}>
      <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
        <div style={{ width: 56, height: 8, background: pop }} />
        <div style={{ fontSize: fitSize(card.name, 380, 88, 6), fontWeight: 700, letterSpacing: 6, marginTop: 24 }}>{card.name}</div>
        <div style={{ fontSize: 28, marginTop: 8, color: pop === "#3A6DDE" || pop === "#BF2E23" || pop === "#689289" ? "#ffffff" : pop }}>
          {card.title}
        </div>
        <div style={{ fontSize: 22, marginTop: 14 }}>{card.org}</div>
        <div style={{ display: "flex", flex: 1 }} />
        {contacts(card, 20, "#ffffff")}
      </div>
      <div style={{ display: "flex", alignItems: "flex-end" }}>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", background: "#ffffff", padding: 10 }}>
          {qrImg(p.qrUrl, 180)}
          {qrCaption(p, 16)}
        </div>
      </div>
    </div>
  );
}

/** 橫式・色帶：中間一條主題色寬帶橫過，姓名反白在帶上 */
function lBand(p: Parts) {
  const { card, t } = p;
  return (
    <div style={page(720, 480, { flexDirection: "column", position: "relative" })}>
      <div style={{ display: "flex", fontSize: 22, padding: "40px 48px 0 48px", height: 110, alignItems: "flex-start" }}>
        {card.org}
      </div>
      <div style={{ display: "flex", height: 150 }}>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            flex: 1,
            background: t.accent,
            color: t.onAccent,
            padding: "0 48px",
          }}
        >
          <div style={{ fontSize: fitSize(card.name, 380, 76, 6), fontWeight: 700, letterSpacing: 6 }}>{card.name}</div>
          <div style={{ fontSize: 26, marginTop: 4 }}>{card.title}</div>
        </div>
        <div style={{ display: "flex", width: 240 }} />
      </div>
      <div style={{ display: "flex", flex: 1, padding: "24px 48px 32px 48px" }}>{contacts(card, 20)}</div>
      <div style={{ position: "absolute", right: 36, top: 70, display: "flex" }}>{qrBlock(p, 190)}</div>
    </div>
  );
}

/** 直式・直書：姓名、職稱由上往下直排，東方感（參考日式直式名片） */
function pVertical(p: Parts) {
  const { card, t } = p;
  const col = (text: string, size: number, extra: Record<string, string | number> = {}) => (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", ...extra }}>
      {[...text].map((ch, i) => (
        <div key={i} style={{ display: "flex", fontSize: size, lineHeight: 1.08 }}>
          {ch}
        </div>
      ))}
    </div>
  );
  const n = Math.max(1, [...card.name].length);
  const nameSize = Math.min(128, Math.floor(600 / n));
  const titleSize = Math.min(38, Math.floor(460 / Math.max(1, [...card.title].length)));
  return (
    <div style={page(480, 720, { padding: "48px 44px 44px 44px" })}>
      <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
        <div style={{ width: 10, height: 64, background: t.accent }} />
        <div style={{ fontSize: 22, marginTop: 24, maxWidth: 200 }}>{card.org}</div>
        <div style={{ display: "flex", marginTop: 16 }}>{contacts(card, 18)}</div>
        <div style={{ display: "flex", flex: 1 }} />
        {qrBlock(p, 170)}
      </div>
      <div style={{ display: "flex", alignItems: "flex-start", gap: 18 }}>
        {col(card.title, titleSize, { color: t.accentText, marginTop: nameSize * 0.6 })}
        {col(card.name, nameSize, { fontWeight: 700 })}
      </div>
    </div>
  );
}

/** 直式・字首徽章：用姓名第一個字做成圓形徽章，沒有 Logo 也有品牌感 */
function pMonogram(p: Parts) {
  const { card, t } = p;
  const initial = [...card.name][0] ?? "";
  return (
    <div style={page(480, 720, { flexDirection: "column", alignItems: "center", padding: "52px 44px 40px 44px" })}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          width: 180,
          height: 180,
          borderRadius: 90,
          background: t.accent,
          color: t.onAccent,
          fontSize: 104,
          fontWeight: 700,
        }}
      >
        {initial}
      </div>
      <div style={{ fontSize: fitSize(card.name, 392, 60, 8), fontWeight: 700, letterSpacing: 8, marginTop: 28, display: "flex" }}>
        {card.name}
      </div>
      <div style={{ fontSize: 26, marginTop: 6, color: t.accentText, display: "flex" }}>{card.title}</div>
      <div style={{ fontSize: 21, marginTop: 8, display: "flex" }}>{card.org}</div>
      <div style={{ display: "flex", flex: 1 }} />
      <div style={{ display: "flex", width: "100%", alignItems: "flex-end", justifyContent: "space-between" }}>
        <div style={{ display: "flex", marginBottom: 8 }}>{contacts(card, 19)}</div>
        {qrBlock(p, 150)}
      </div>
    </div>
  );
}

/** 橫式・藍圖：深色底＋白色格線，像工程藍圖（主題色當底色，黃色改用藍） */
function lBlueprint(p: Parts) {
  const { card } = p;
  const bg = p.t.accent === "#FFFF38" ? "#3A6DDE" : p.t.accent;
  const lines = [];
  for (let x = 48; x < 720; x += 48)
    lines.push(<div key={`x${x}`} style={{ position: "absolute", left: x, top: 0, width: 1, height: 480, background: "#ffffff", display: "flex" }} />);
  for (let y = 48; y < 480; y += 48)
    lines.push(<div key={`y${y}`} style={{ position: "absolute", left: 0, top: y, width: 720, height: 1, background: "#ffffff", display: "flex" }} />);
  return (
    <div style={page(720, 480, { background: bg, color: "#ffffff", position: "relative" })}>
      {lines}
      <div
        style={{
          position: "absolute",
          left: 36,
          top: 36,
          right: 36,
          bottom: 36,
          border: "4px solid #ffffff",
          background: bg,
          display: "flex",
          padding: "28px 28px 24px 32px",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
          <div style={{ fontSize: 18, letterSpacing: 4 }}>{card.org}</div>
          <div style={{ fontSize: fitSize(card.name, 360, 80, 6), fontWeight: 700, letterSpacing: 6, marginTop: 14 }}>
            {card.name}
          </div>
          <div style={{ fontSize: 26, marginTop: 6 }}>{card.title}</div>
          <div style={{ display: "flex", flex: 1 }} />
          {contacts(card, 19, "#ffffff")}
        </div>
        <div style={{ display: "flex", alignItems: "flex-end" }}>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", background: "#ffffff", padding: 8 }}>
            {qrImg(p.qrUrl, 170)}
            {qrCaption(p, 15)}
          </div>
        </div>
      </div>
    </div>
  );
}

/** 橫式・圖紋：左側主題色圓點重複圖紋取代 Logo，右側資訊 */
function lPattern(p: Parts) {
  const { card, t } = p;
  const dots = [];
  for (let y = 18; y < 480; y += 40)
    for (let x = 18 + (((y - 18) / 40) % 2) * 20; x < 240; x += 40)
      dots.push(
        <div
          key={`${x}-${y}`}
          style={{ position: "absolute", left: x, top: y, width: 16, height: 16, borderRadius: 8, background: t.accent, display: "flex" }}
        />,
      );
  return (
    <div style={page(720, 480)}>
      <div style={{ display: "flex", position: "relative", width: 250, height: 480 }}>{dots}</div>
      <div style={{ display: "flex", width: 8, background: "#000000" }} />
      <div style={{ display: "flex", flexDirection: "column", flex: 1, padding: "44px 32px 32px 36px" }}>
        <div style={{ fontSize: fitSize(card.name, 400, 72, 6), fontWeight: 700, letterSpacing: 6 }}>{card.name}</div>
        <div style={{ fontSize: 26, marginTop: 6, color: t.accentText }}>{card.title}</div>
        <div style={{ fontSize: 21, marginTop: 10 }}>{card.org}</div>
        <div style={{ display: "flex", flex: 1 }} />
        <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between" }}>
          <div style={{ display: "flex", marginBottom: 8 }}>{contacts(card, 18)}</div>
          {qrBlock(p, 150)}
        </div>
      </div>
    </div>
  );
}


// ── 魔法陣：QR 放正中央，外圍是同心圓、八芒星、自創符文環與刻度（線條至少 3 像素，電子紙才看得清楚）──

/** 自創符文（不是任何真實文字）：在 16×22 的格子裡用幾筆直線、圓、三角組成 */
const RUNES = [
  "M8 1V21M2 7L14 7M2 15L14 15",
  "M2 1L14 21M14 1L8 11",
  "M8 1L2 21M8 1L14 21M4 14H12",
  "M2 1V21M2 11L14 1M2 11L14 21",
  "M8 11m-6 0a6 6 0 1 0 12 0a6 6 0 1 0 -12 0M8 1V5M8 17V21",
  "M2 21V1L14 11L2 21",
  "M14 1H2V11H14V21H2",
  "M8 1V21M8 6L2 1M8 6L14 1M8 16L2 21M8 16L14 21",
  "M2 1L14 1L8 21Z",
  "M2 11H14M8 1V21M2 1L14 21",
  "M2 21L8 1L14 21M8 13V21",
  "M2 1V21H14M8 7V15",
];

function magicCircleSvg(size: number, line: string, qrHole: number): string {
  const c = size / 2;
  const rOuter = c - 4;
  const rTick = rOuter - 14;
  const rRuneOut = rTick - 6;
  const rRuneIn = rRuneOut - 40;
  const rStar = rRuneIn - 4;
  const rInner = Math.ceil((qrHole / 2) * Math.SQRT2) + 6;
  const pt = (r: number, deg: number) => {
    const a = ((deg - 90) * Math.PI) / 180;
    return `${(c + r * Math.cos(a)).toFixed(1)} ${(c + r * Math.sin(a)).toFixed(1)}`;
  };
  let g = "";
  // 同心圓
  for (const [r, w] of [
    [rOuter, 4],
    [rTick, 3],
    [rRuneOut, 4],
    [rRuneIn, 4],
    [rInner, 4],
  ] as const)
    g += `<circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke-width="${w}"/>`;
  // 外圈刻度：每 5 度一刻，每 45 度一個實心點
  for (let d = 0; d < 360; d += 5) {
    if (d % 45 === 0) {
      const [x, y] = pt((rOuter + rTick) / 2, d).split(" ");
      g += `<circle cx="${x}" cy="${y}" r="5" fill="${line}" stroke="none"/>`;
    } else {
      g += `<path d="M${pt(rOuter, d)}L${pt(d % 15 === 0 ? rTick : rOuter - 7, d)}" stroke-width="3"/>`;
    }
  }
  // 符文環：符文沿圓周排列、朝外
  const n = 24;
  const runeR = (rRuneOut + rRuneIn) / 2;
  for (let i = 0; i < n; i++) {
    const d = (360 / n) * i + 360 / n / 2;
    const [x, y] = pt(runeR, d).split(" ");
    g += `<g transform="translate(${x} ${y}) rotate(${d}) translate(-8 -11)"><path d="${RUNES[i % RUNES.length]}" fill="none" stroke-width="3"/></g>`;
  }
  // 八芒星（兩個正方形疊 45 度），頂點碰到符文環內圈
  for (const off of [0, 45]) {
    g += `<path d="M${[0, 90, 180, 270].map((d) => pt(rStar, d + off)).join("L")}Z" fill="none" stroke-width="4"/>`;
  }
  // 八個頂點上的小圓
  for (let d = 0; d < 360; d += 45) {
    const [x, y] = pt(rStar - 2, d).split(" ");
    g += `<circle cx="${x}" cy="${y}" r="9" fill="none" stroke-width="3"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><g stroke="${line}" stroke-linecap="round" stroke-linejoin="round">${g}</g></svg>`;
}

/** 魔法陣＋中央 QR（QR 底下墊白色圓角方塊，留安靜區，掃描才穩） */
function magicCircle(p: Parts, size: number, line: string, bg: string) {
  const qrPx = Math.round(size * 0.42);
  const hole = qrPx + 12;
  const svg = magicCircleSvg(size, line, hole);
  return (
    <div style={{ display: "flex", position: "relative", width: size, height: size }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`}
        width={size}
        height={size}
        alt=""
        style={{ position: "absolute", left: 0, top: 0 }}
      />
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: size,
          height: size,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <div style={{ display: "flex", background: "#ffffff", padding: 6, borderRadius: 6, border: `4px solid ${bg === "#ffffff" ? line : "#ffffff"}` }}>
          {qrImg(p.qrUrl, qrPx)}
        </div>
      </div>
    </div>
  );
}

/** 魔法陣配色：主題色當底、白線（像藍圖）；黃色底太亮，改成黑線 */
function magicColors(t: Theme) {
  const yellow = t.accent === "#FFFF38";
  return { bg: t.accent, line: yellow ? "#000000" : "#ffffff", text: yellow ? "#000000" : "#ffffff" };
}

const scanHint = (p: Parts) => (p.kind === "LINE" ? "掃描加 LINE" : p.kind === "網站" ? "掃描開啟網站" : "");

/** 直式・魔法陣：上方大魔法陣、QR 在陣心，下方只放姓名、職稱、公司（重點是掃 QR） */
function pMagic(p: Parts) {
  const { card } = p;
  const m = magicColors(p.t);
  return (
    <div style={page(480, 720, { background: m.bg, color: m.text, flexDirection: "column", alignItems: "center" })}>
      <div style={{ display: "flex", marginTop: 22 }}>{magicCircle(p, 440, m.line, m.bg)}</div>
      <div style={{ display: "flex", fontSize: 18, letterSpacing: 6, marginTop: 6 }}>{scanHint(p)}</div>
      <div style={{ display: "flex", width: 360, height: 3, background: m.line, marginTop: 12 }} />
      <div style={{ display: "flex", fontSize: fitSize(card.name, 400, 64, 8), fontWeight: 700, letterSpacing: 8, marginTop: 14 }}>
        {card.name}
      </div>
      <div style={{ display: "flex", fontSize: 24, marginTop: 6 }}>{card.title}</div>
      <div style={{ display: "flex", fontSize: 20, marginTop: 6, letterSpacing: 2 }}>{card.org}</div>
    </div>
  );
}

/** 橫式・魔法陣：右側大魔法陣、QR 在陣心，左側只放公司、姓名、職稱（重點是掃 QR） */
function lMagic(p: Parts) {
  const { card } = p;
  const m = magicColors(p.t);
  return (
    <div style={page(720, 480, { background: m.bg, color: m.text })}>
      <div style={{ display: "flex", flexDirection: "column", width: 270, padding: "40px 0 34px 34px" }}>
        <div style={{ fontSize: 17, letterSpacing: 3 }}>{card.org}</div>
        <div style={{ display: "flex", width: 60, height: 4, background: m.line, marginTop: 14 }} />
        <div style={{ fontSize: fitSize(card.name, 230, 64, 4), fontWeight: 700, letterSpacing: 4, marginTop: 18 }}>
          {card.name}
        </div>
        <div style={{ fontSize: 22, marginTop: 6 }}>{card.title}</div>
        <div style={{ display: "flex", flex: 1 }} />
        <div style={{ display: "flex", fontSize: 17, letterSpacing: 3, fontWeight: 700 }}>
          {scanHint(p) ? `${scanHint(p)} →` : ""}
        </div>
      </div>
      <div style={{ display: "flex", flex: 1, alignItems: "center", justifyContent: "center" }}>
        {magicCircle(p, 440, m.line, m.bg)}
      </div>
    </div>
  );
}

const LAYOUTS: Record<TemplateId, (p: Parts) => ReactElement> = {
  "p-minimal": pMinimal,
  "p-block": pBlock,
  "p-center": pCenter,
  "p-geo": pGeo,
  "l-split": lSplit,
  "l-editorial": lEditorial,
  "l-dark": lDark,
  "l-band": lBand,
  "p-vertical": pVertical,
  "p-monogram": pMonogram,
  "l-blueprint": lBlueprint,
  "l-pattern": lPattern,
  "p-magic": pMagic,
  "l-magic": lMagic,
};

export async function renderCard(
  card: CardData,
  panelId: PanelId = DEFAULT_PANEL,
  template: TemplateId = DEFAULT_TEMPLATE,
  accent: AccentId = DEFAULT_ACCENT,
): Promise<Buffer> {
  const label = lineLabel(card.line, 22);
  const parts: Parts = { card, t: theme(accent), label, kind: qrKind(card.line), qrUrl: lineUrl(card.line) };
  const allText = `${card.name}${card.title}${card.org}${card.phone}${card.email}${label}LINE網站…掃描加開啟→｜`;
  const [regular, bold] = await Promise.all([loadFont(allText, 400), loadFont(allText, 700)]);

  let w = PANELS[panelId].w;
  let h = PANELS[panelId].h;
  let el: ReactElement;
  if (panelId === "154") el = layout154(parts);
  else {
    if (isLandscape(template)) [w, h] = [h, w];
    el = LAYOUTS[template](parts);
  }

  const img = new ImageResponse(el, {
    width: w,
    height: h,
    fonts: [
      { name: "NotoTC", data: regular, weight: 400, style: "normal" },
      { name: "NotoTC", data: bold, weight: 700, style: "normal" },
    ],
  });
  return Buffer.from(await img.arrayBuffer());
}
