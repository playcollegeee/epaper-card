// 名片排版：用 next/og 把版面畫成 PNG，再交給 epd.ts 轉成面板格式
// 版面依 2026-11 已定案的名片風格：極簡留白、品牌四色條
//   1.54 吋（240×240）：左資訊右 QR
//   3.7 吋（480×720 直式）：上方大字姓名職稱，下方大 QR

import { ImageResponse } from "next/og";
import QRCode from "qrcode";
import { lineLabel, lineUrl, type CardData } from "./card";
import { DEFAULT_PANEL, PANELS, type PanelId } from "./epd";

const BRAND = ["#FBC20F", "#5CBEAA", "#EA5754", "#5098D2"]; // 黃 綠 紅 藍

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

function brandBar(height: number) {
  return (
    <div style={{ display: "flex", height }}>
      {BRAND.map((c) => (
        <div key={c} style={{ flex: 1, background: c }} />
      ))}
    </div>
  );
}

function qrImg(qr: { svg: string; size: number } | null) {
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

/** 1.54 吋：240×240，左資訊右 QR */
function layout154(card: CardData, label: string) {
  const qr = qrSvg(lineUrl(card.line), 110);
  return (
    <div
      style={{
        width: 240,
        height: 240,
        display: "flex",
        flexDirection: "column",
        background: "#ffffff",
        color: "#000000",
        fontFamily: "NotoTC",
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", padding: "16px 14px 0 14px" }}>
        <div style={{ fontSize: 13, fontWeight: 400 }}>{card.org}</div>
        <div style={{ fontSize: fitSize(card.name, 212, 38, 2), fontWeight: 700, marginTop: 6, letterSpacing: 2 }}>
          {card.name}
        </div>
        <div style={{ fontSize: 16, fontWeight: 400, marginTop: 2, color: "#EA5754" }}>{card.title}</div>
      </div>
      <div
        style={{
          display: "flex",
          flex: 1,
          alignItems: "flex-end",
          justifyContent: "space-between",
          padding: "0 10px 8px 14px",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", fontSize: 12, marginBottom: 6, maxWidth: 100 }}>
          {label ? <div style={{ fontWeight: 700 }}>LINE</div> : null}
          {label ? <div>{label}</div> : null}
        </div>
        {qrImg(qr)}
      </div>
      {brandBar(8)}
    </div>
  );
}

/** 3.7 吋：480×720 直式，上方大字、下方大 QR */
function layout370(card: CardData, label: string) {
  const qr = qrSvg(lineUrl(card.line), 250);
  return (
    <div
      style={{
        width: 480,
        height: 720,
        display: "flex",
        flexDirection: "column",
        background: "#ffffff",
        color: "#000000",
        fontFamily: "NotoTC",
      }}
    >
      {brandBar(14)}
      <div style={{ display: "flex", flexDirection: "column", padding: "40px 40px 0 40px" }}>
        <div style={{ fontSize: 26, fontWeight: 400 }}>{card.org}</div>
        <div
          style={{
            fontSize: fitSize(card.name, 400, 92, 6),
            fontWeight: 700,
            marginTop: 22,
            letterSpacing: 6,
            lineHeight: 1.1,
          }}
        >
          {card.name}
        </div>
        <div style={{ fontSize: 34, fontWeight: 400, marginTop: 10, color: "#EA5754" }}>{card.title}</div>
        <div style={{ width: 72, height: 6, background: "#5098D2", marginTop: 28 }} />
      </div>
      <div
        style={{
          display: "flex",
          flex: 1,
          alignItems: "flex-end",
          justifyContent: "space-between",
          padding: "0 32px 28px 40px",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", fontSize: 22, marginBottom: 14, maxWidth: 180 }}>
          {label ? <div style={{ fontWeight: 700, fontSize: 26 }}>LINE</div> : null}
          {label ? <div style={{ marginTop: 4 }}>{label}</div> : null}
          {label ? <div style={{ marginTop: 10, fontSize: 18 }}>掃描加好友</div> : null}
        </div>
        {qrImg(qr)}
      </div>
      {brandBar(14)}
    </div>
  );
}

export async function renderCard(card: CardData, panelId: PanelId = DEFAULT_PANEL): Promise<Buffer> {
  const { w, h } = PANELS[panelId];
  const label = lineLabel(card.line, panelId === "370" ? 16 : 12);
  const allText = `${card.org}${card.name}${card.title}${label}LINE掃描加好友…`;
  const [regular, bold] = await Promise.all([loadFont(allText, 400), loadFont(allText, 700)]);

  const img = new ImageResponse(panelId === "370" ? layout370(card, label) : layout154(card, label), {
    width: w,
    height: h,
    fonts: [
      { name: "NotoTC", data: regular, weight: 400, style: "normal" },
      { name: "NotoTC", data: bold, weight: 700, style: "normal" },
    ],
  });
  return Buffer.from(await img.arrayBuffer());
}
