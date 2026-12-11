// 名片排版：用 next/og 把版面畫成 PNG，再交給 epd.ts 轉成面板格式
//   1.54 吋（240×240）：一種版型，左資訊右 QR
//   3.7 吋：6 種版型（直式 480×720 三種、橫式 720×480 三種）
// 大面積色塊只用面板的純色（黑、紅、藍、黃、綠），電子紙上才不會變成棋盤格混色

import { ImageResponse } from "next/og";
import QRCode from "qrcode";
import { lineLabel, lineUrl, type CardData } from "./card";
import { DEFAULT_PANEL, DEFAULT_TEMPLATE, isLandscape, PANELS, type PanelId, type TemplateId } from "./epd";

const BRAND = ["#FBC20F", "#5CBEAA", "#EA5754", "#5098D2"]; // 黃 綠 紅 藍

// 面板純色（實測色卡校正後的值，轉檔時會對到單一色碼）
const INK = { black: "#000000", red: "#BF2E23", blue: "#3A6DDE", yellow: "#FFFF38", green: "#689289" };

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

type Parts = { card: CardData; label: string; qrUrl: string };

function lineBlock(label: string, size: number, color = "#000000", align: "flex-start" | "center" = "flex-start") {
  if (!label) return null;
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: align, color, fontSize: size }}>
      <div style={{ fontWeight: 700, fontSize: size * 1.15 }}>LINE</div>
      <div style={{ marginTop: 2 }}>{label}</div>
      <div style={{ marginTop: 6, fontSize: size * 0.8 }}>掃描加好友</div>
    </div>
  );
}

const page = (w: number, h: number, extra: Record<string, string | number> = {}) => ({
  width: w,
  height: h,
  display: "flex",
  background: "#ffffff",
  color: "#000000",
  fontFamily: "NotoTC",
  ...extra,
});

/** 直式・色塊標頭：上方藍色色塊放白字姓名 */
function pHeader({ card, label, qrUrl }: Parts) {
  return (
    <div style={page(480, 720, { flexDirection: "column" })}>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          background: INK.blue,
          color: "#ffffff",
          padding: "44px 40px 36px 40px",
        }}
      >
        <div style={{ fontSize: 24 }}>{card.org}</div>
        <div style={{ fontSize: fitSize(card.name, 400, 88, 6), fontWeight: 700, marginTop: 18, letterSpacing: 6 }}>
          {card.name}
        </div>
      </div>
      <div style={{ display: "flex", height: 12, background: INK.yellow }} />
      <div style={{ fontSize: 34, padding: "28px 40px 0 40px", color: INK.red, display: "flex" }}>{card.title}</div>
      <div style={{ display: "flex", flex: 1, alignItems: "flex-end", justifyContent: "space-between", padding: "0 32px 36px 40px" }}>
        {lineBlock(label, 22)}
        {qrImg(qrSvg(qrUrl, 220))}
      </div>
    </div>
  );
}

/** 直式・置中經典：全部置中，姓名下一條黃線 */
function pCenter({ card, label, qrUrl }: Parts) {
  return (
    <div style={page(480, 720, { flexDirection: "column", alignItems: "center", border: `10px solid ${INK.black}` })}>
      <div style={{ fontSize: 24, marginTop: 56, display: "flex" }}>{card.org}</div>
      <div style={{ fontSize: fitSize(card.name, 380, 84, 8), fontWeight: 700, marginTop: 30, letterSpacing: 8, display: "flex" }}>
        {card.name}
      </div>
      <div style={{ width: 120, height: 8, background: INK.yellow, marginTop: 18, display: "flex" }} />
      <div style={{ fontSize: 30, marginTop: 20, color: INK.red, display: "flex" }}>{card.title}</div>
      <div style={{ display: "flex", flex: 1 }} />
      {qrImg(qrSvg(qrUrl, 210))}
      <div style={{ display: "flex", marginTop: 8, marginBottom: 40, fontSize: 20 }}>
        {label ? `LINE：${label}` : ""}
      </div>
    </div>
  );
}

/** 橫式・左右經典：左資訊、右 QR、底部品牌條 */
function lClassic({ card, label, qrUrl }: Parts) {
  return (
    <div style={page(720, 480, { flexDirection: "column" })}>
      <div style={{ display: "flex", flex: 1, padding: "48px 40px 24px 48px", justifyContent: "space-between" }}>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 24 }}>{card.org}</div>
          <div style={{ fontSize: fitSize(card.name, 400, 84, 6), fontWeight: 700, marginTop: 20, letterSpacing: 6 }}>
            {card.name}
          </div>
          <div style={{ fontSize: 32, marginTop: 8, color: INK.red }}>{card.title}</div>
          <div style={{ display: "flex", flex: 1 }} />
          {lineBlock(label, 20)}
        </div>
        <div style={{ display: "flex", alignItems: "flex-end" }}>{qrImg(qrSvg(qrUrl, 220))}</div>
      </div>
      {brandBar(16)}
    </div>
  );
}

/** 橫式・側邊色條：左側直立四色條 */
function lStripe({ card, label, qrUrl }: Parts) {
  return (
    <div style={page(720, 480)}>
      <div style={{ display: "flex", flexDirection: "column", width: 28 }}>
        {[INK.yellow, INK.green, INK.red, INK.blue].map((c) => (
          <div key={c} style={{ flex: 1, background: c }} />
        ))}
      </div>
      <div style={{ display: "flex", flexDirection: "column", flex: 1, padding: "56px 24px 40px 44px" }}>
        <div style={{ fontSize: fitSize(card.name, 380, 80, 6), fontWeight: 700, letterSpacing: 6 }}>{card.name}</div>
        <div style={{ fontSize: 30, marginTop: 10, color: INK.blue }}>{card.title}</div>
        <div style={{ width: 64, height: 6, background: INK.black, marginTop: 24 }} />
        <div style={{ fontSize: 24, marginTop: 20 }}>{card.org}</div>
        <div style={{ display: "flex", flex: 1 }} />
        {label ? <div style={{ fontSize: 20 }}>{`LINE：${label}`}</div> : null}
      </div>
      <div style={{ display: "flex", alignItems: "center", paddingRight: 36 }}>{qrImg(qrSvg(qrUrl, 230))}</div>
    </div>
  );
}

/** 橫式・大字黑底：上方大字姓名，下方黑色帶狀放職稱與單位 */
function lBold({ card, label, qrUrl }: Parts) {
  return (
    <div style={page(720, 480, { flexDirection: "column" })}>
      <div style={{ display: "flex", flex: 1, padding: "40px 40px 0 48px", justifyContent: "space-between" }}>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: fitSize(card.name, 420, 110, 8), fontWeight: 700, letterSpacing: 8, lineHeight: 1.1 }}>
            {card.name}
          </div>
          <div style={{ width: 90, height: 10, background: INK.red, marginTop: 16 }} />
          <div style={{ display: "flex", flex: 1 }} />
          {label ? <div style={{ fontSize: 20, marginBottom: 20 }}>{`LINE：${label}`}</div> : null}
        </div>
        <div style={{ display: "flex", alignItems: "flex-end", paddingBottom: 16 }}>{qrImg(qrSvg(qrUrl, 200))}</div>
      </div>
      <div
        style={{
          display: "flex",
          height: 120,
          background: INK.black,
          color: "#ffffff",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 48px",
        }}
      >
        <div style={{ fontSize: 34, fontWeight: 700, color: INK.yellow }}>{card.title}</div>
        <div style={{ fontSize: 24 }}>{card.org}</div>
      </div>
    </div>
  );
}

export async function renderCard(
  card: CardData,
  panelId: PanelId = DEFAULT_PANEL,
  template: TemplateId = DEFAULT_TEMPLATE,
): Promise<Buffer> {
  const label = lineLabel(card.line, panelId === "370" ? 16 : 12);
  const allText = `${card.org}${card.name}${card.title}${label}LINE掃描加好友：…`;
  const [regular, bold] = await Promise.all([loadFont(allText, 400), loadFont(allText, 700)]);

  let w = PANELS[panelId].w;
  let h = PANELS[panelId].h;
  let el;
  if (panelId === "154") el = layout154(card, label);
  else {
    const parts: Parts = { card, label, qrUrl: lineUrl(card.line) };
    if (isLandscape(template)) [w, h] = [h, w];
    el = {
      "p-minimal": () => layout370(card, label),
      "p-header": () => pHeader(parts),
      "p-center": () => pCenter(parts),
      "l-classic": () => lClassic(parts),
      "l-stripe": () => lStripe(parts),
      "l-bold": () => lBold(parts),
    }[template]();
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
