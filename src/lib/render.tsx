// 名片排版：用 next/og 把版面畫成 240×240 PNG，再交給 epd.ts 轉成面板格式
// 版面依 2026-11 已定案的名片風格：極簡留白、左資訊右 QR、底部品牌四色條

import { ImageResponse } from "next/og";
import QRCode from "qrcode";
import type { CardData } from "./card";
import { H, W } from "./epd";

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

export async function renderCard(card: CardData): Promise<Buffer> {
  const qr = qrSvg(card.line ? `https://line.me/ti/p/~${card.line}` : "", 110);
  const allText = `${card.org}${card.name}${card.title}${card.line}LINE`;
  const [regular, bold] = await Promise.all([loadFont(allText, 400), loadFont(allText, 700)]);

  const img = new ImageResponse(
    (
      <div
        style={{
          width: W,
          height: H,
          display: "flex",
          flexDirection: "column",
          background: "#ffffff",
          color: "#000000",
          fontFamily: "NotoTC",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", padding: "16px 14px 0 14px" }}>
          <div style={{ fontSize: 13, fontWeight: 400 }}>{card.org}</div>
          <div style={{ fontSize: 38, fontWeight: 700, marginTop: 6, letterSpacing: 2 }}>{card.name}</div>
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
          <div style={{ display: "flex", flexDirection: "column", fontSize: 12, marginBottom: 6 }}>
            {card.line ? <div style={{ fontWeight: 700 }}>LINE</div> : null}
            {card.line ? <div>{card.line}</div> : null}
          </div>
          {qr ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={`data:image/svg+xml;base64,${Buffer.from(qr.svg).toString("base64")}`}
              width={qr.size}
              height={qr.size}
              alt=""
            />
          ) : null}
        </div>
        <div style={{ display: "flex", height: 8 }}>
          {BRAND.map((c) => (
            <div key={c} style={{ flex: 1, background: c }} />
          ))}
        </div>
      </div>
    ),
    {
      width: W,
      height: H,
      fonts: [
        { name: "NotoTC", data: regular, weight: 400, style: "normal" },
        { name: "NotoTC", data: bold, weight: 700, style: "normal" },
      ],
    },
  );
  return Buffer.from(await img.arrayBuffer());
}
