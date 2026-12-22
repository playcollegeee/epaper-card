// 特殊款的魔法陣（3.7 吋，其他主題在 special.tsx）：QR 在陣心，以掃描為重點，只放姓名、職稱、公司
//   2026-12-14 使用者定案兩種配色，固定不隨主題色改變：
//   米色版＝灰綠底（綠白交錯，面板做不出真米色）、黑線、自創符文
//   灰色版＝灰底（黑白交錯）、白線、暖黃點綴（紅黃交錯）、北歐符文

import { ImageResponse } from "next/og";
import type { ReactNode } from "react";
import sharp from "sharp";
import { qrKind, type CardData } from "./card";
import { isLandscape, type MagicTemplateId } from "./panels";
import { At, initial, Line, loadFonts, Qr } from "./studio";

// 顏色都是 epd.ts 調色盤裡的值，轉檔時會剛好對到同一色
const BEIGE = "#d3dbc1";
const GRAY = "#838ca9";
const GOLD = "#ffc74e";
const K = "#121635";
const W = "#ffffff";

const rad = (deg: number) => ((deg - 90) * Math.PI) / 180;
/** 圓上的點，0 度在正上方、順時針 */
export const on = (cx: number, cy: number, r: number, deg: number): [string, string] => [
  (cx + r * Math.cos(rad(deg))).toFixed(1),
  (cy + r * Math.sin(rad(deg))).toFixed(1),
];
export const diamond = (x: number, y: number, r: number, fill: string) =>
  `<path d="M${x} ${y - r}L${x + r} ${y}L${x} ${y + r}L${x - r} ${y}Z" fill="${fill}" stroke="none"/>`;

/** 自創符文（不是任何真實文字）：16×22 的格子裡用幾筆直線、圓、三角組成 */
const GLYPHS = [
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

/** 北歐符文 20 個（10×16 的格子）；避開曾被極端團體借用的 4 個 */
const RUNES = [
  "M2 0V16M2 6L9 1M2 10L9 5",
  "M2 16V0L8 5V16",
  "M2 0V16M2 4L8 8L2 12",
  "M2 0V16M2 1L8 5M2 6L8 10",
  "M2 16V0L8 4L2 8L8 16",
  "M7 3L2 8L7 13",
  "M1 1L9 15M9 1L1 15",
  "M2 16V0L8 4L2 8",
  "M1 0V16M9 0V16M1 6L9 10",
  "M5 0V16M2 6L8 10",
  "M5 0V16",
  "M4 2L1 6L4 10M6 6L9 10L6 14",
  "M8 3L5 0V16L2 13",
  "M2 16V0L5 4L8 0M2 16L5 12L8 16",
  "M2 0V16M2 0L8 4L2 8L8 12L2 16",
  "M1 16V0L5 4L9 0V16",
  "M1 16V0L9 7M9 16V0L1 7",
  "M2 16V0L8 5",
  "M5 2L9 8L5 14L1 8Z",
  "M1 1V15L9 1V15Z",
];

/** 米色版的陣：同心圓、刻度、符文環、兩個正方形疊成的八芒星 */
function beigeCircle(cx: number, cy: number): string {
  const ring = (r: number, w: number) => `<circle cx="${cx}" cy="${cy}" r="${r}" stroke-width="${w}"/>`;
  let g = ring(216, 4) + ring(202, 3) + ring(196, 4) + ring(156, 4) + ring(147, 4);
  for (let d = 0; d < 360; d += 5) {
    if (d % 45 === 0) {
      const [x, y] = on(cx, cy, 209, d);
      g += `<circle cx="${x}" cy="${y}" r="5" fill="${K}" stroke="none"/>`;
    } else g += `<path d="M${on(cx, cy, 216, d)}L${on(cx, cy, d % 15 === 0 ? 202 : 209, d)}" stroke-width="3"/>`;
  }
  for (let i = 0; i < 24; i++) {
    const d = i * 15 + 7.5;
    g += `<path transform="translate(${on(cx, cy, 176, d)}) rotate(${d}) translate(-8 -11)" d="${GLYPHS[i % 12]}" stroke-width="3"/>`;
  }
  for (const off of [0, 45]) g += `<path d="M${[0, 90, 180, 270].map((d) => on(cx, cy, 152, d + off)).join("L")}Z" stroke-width="4"/>`;
  for (let d = 0; d < 360; d += 45) {
    const [x, y] = on(cx, cy, 150, d);
    g += `<circle cx="${x}" cy="${y}" r="9" stroke-width="3"/>`;
  }
  return `<g fill="none" stroke="${K}" stroke-linecap="round" stroke-linejoin="round">${g}</g>`;
}

/** 灰色版的陣：斜切細框、細線圓環、四方位暖黃節點、QR 封印角標 */
function grayCircle(w: number, h: number, cx: number, cy: number): string {
  const a = 14; // 外框內縮
  const c = 36; // 斜切角
  const frame = `<path d="M${c} ${a}H${w - c}L${w - a} ${c}V${h - c}L${w - c} ${h - a}H${c}L${a} ${h - c}V${c}Z" stroke-width="2"/>`;
  const dots = [[22, 22], [w - 22, 22], [22, h - 22], [w - 22, h - 22]].map(([x, y]) => diamond(x, y, 5, W)).join("");
  const ring = (r: number, sw = 2) => `<circle cx="${cx}" cy="${cy}" r="${r}" stroke-width="${sw}"/>`;
  let g = ring(226, 3) + ring(220) + ring(209) + ring(181) + ring(166);
  for (let d = 0; d < 360; d += 5) g += `<path d="M${on(cx, cy, 220, d)}L${on(cx, cy, d % 15 === 0 ? 211 : 215, d)}" stroke-width="2"/>`;
  for (let d = 7.5; d < 360; d += 15) {
    const [x, y] = on(cx, cy, 173.5, d);
    g += `<circle cx="${x}" cy="${y}" r="2.2" fill="${W}" stroke="none"/>`;
  }
  // 每個象限 5 個符文，四方位留給節點
  for (let i = 0; i < 20; i++) {
    const d = Math.floor(i / 5) * 90 + ((i % 5) + 1) * 15;
    g += `<path transform="translate(${on(cx, cy, 195, d)}) rotate(${d}) translate(-5 -8)" d="${RUNES[i]}" stroke-width="2"/>`;
  }
  g += `<path d="M${[0, 90, 180, 270].map((d) => on(cx, cy, 181, d)).join("L")}Z" stroke-width="2"/>`;
  const s = 127;
  g += `<rect x="${cx - s}" y="${cy - s}" width="${s * 2}" height="${s * 2}" stroke-width="3"/>`;
  for (const x of [cx - s, cx + s]) for (const y of [cy - s, cy + s]) g += `<circle cx="${x}" cy="${y}" r="4" fill="${GRAY}" stroke-width="2"/>`;
  for (let d = 0; d < 360; d += 90) {
    const [x, y] = on(cx, cy, 195, d);
    g += `<circle cx="${x}" cy="${y}" r="13" fill="${GRAY}" stroke-width="2"/><circle cx="${x}" cy="${y}" r="8" fill="${GOLD}" stroke="none"/>`;
  }
  let marks = "";
  const m = 117;
  for (const sx of [-1, 1])
    for (const sy of [-1, 1])
      marks += `M${cx + sx * (m - 20)} ${cy + sy * m}H${cx + sx * m}V${cy + sy * (m - 20)}`;
  return `<g fill="none" stroke="${W}">${frame}${dots}<circle cx="${cx}" cy="${cy}" r="238" fill="${GRAY}" stroke="none"/>${g}</g><path d="${marks}" fill="none" stroke="${GOLD}" stroke-width="5"/>`;
}

/** 陣心：白底 QR；沒填連結就放姓名第一個字，中間才不會空一塊 */
export function Core({ card, cx, cy, box, px }: { card: CardData; cx: number; cy: number; box: number; px: number }) {
  return (
    <At left={cx - box / 2} top={cy - box / 2} width={box} height={box} background={W} borderRadius={4} alignItems="center" justifyContent="center">
      {card.line ? (
        <Qr card={card} px={px} />
      ) : (
        <div style={{ display: "flex", fontFamily: "Garamond, Song, Hei", fontSize: 140, lineHeight: 1, color: K }}>{initial(card)}</div>
      )}
    </At>
  );
}

const BOLD = "JostBold, HeiBlack, Hei";
const SANS = "Jost, Hei";
const SERIF = "Garamond, Song, Hei";

function beigePortrait(card: CardData, hint: string) {
  return (
    <At left={0} top={0} width={480} height={720} fontFamily={SANS} color={K}>
      <Core card={card} cx={240} cy={242} box={194} px={186} />
      <At left={40} top={468} width={400} alignItems="center">
        <Line text={hint} max={400} size={18} spacing={0.33} />
      </At>
      <At left={60} top={505} width={360} height={3} background={K} />
      <At left={40} top={522} width={400} height={176} alignItems="center" justifyContent="center">
        <Line text={card.name} max={400} size={66} spacing={0.12} style={{ fontFamily: BOLD }} />
        <Line text={card.title} max={400} size={24} style={{ marginTop: 6 }} />
        <Line text={card.org} max={400} size={20} spacing={0.08} style={{ marginTop: 6 }} />
      </At>
    </At>
  );
}

function beigeLandscape(card: CardData, hint: string) {
  return (
    <At left={0} top={0} width={720} height={480} fontFamily={SANS} color={K}>
      <Core card={card} cx={495} cy={240} box={194} px={186} />
      <At left={34} top={42} width={236}>
        <Line text={card.org} max={236} size={18} spacing={0.16} />
        {card.org ? <At position="relative" width={60} height={4} background={K} marginTop={12} marginBottom={16} /> : null}
        <Line text={card.name} max={230} size={66} spacing={0.06} style={{ fontFamily: BOLD }} />
        <Line text={card.title} max={230} size={23} style={{ marginTop: 6 }} />
      </At>
      <At left={34} bottom={34}>
        <Line text={hint && `${hint} →`} max={230} size={18} spacing={0.12} style={{ fontFamily: BOLD }} />
      </At>
    </At>
  );
}

function grayPortrait(card: CardData, hint: string) {
  const both = [card.title, card.org].filter(Boolean).join("　");
  return (
    <At left={0} top={0} width={480} height={720} fontFamily={SANS} color={W}>
      <Core card={card} cx={240} cy={247} box={222} px={214} />
      {hint ? (
        <At left={40} top={494} width={400} alignItems="center" color={GOLD} fontFamily="JostBold">
          <Line text="S C A N" max={200} size={20} spacing={0.04} />
        </At>
      ) : null}
      <At left={40} top={530} width={400} alignItems="center">
        <Line text={card.name} max={390} size={64} spacing={0.18} style={{ fontFamily: SERIF }} />
      </At>
      <At left={40} top={642} width={400} alignItems="center">
        <Line text={both} max={384} size={24} spacing={0.06} style={{ alignItems: "center" }} />
      </At>
    </At>
  );
}

function grayLandscape(card: CardData, hint: string) {
  return (
    <At left={0} top={0} width={720} height={480} fontFamily={SANS} color={W}>
      <Core card={card} cx={525} cy={240} box={222} px={214} />
      <At left={36} bottom={278}>
        <Line text={card.name} max={244} size={64} spacing={0.16} style={{ fontFamily: SERIF }} />
      </At>
      <At left={36} top={230}>
        <Line text={card.title} max={246} size={26} spacing={0.06} />
        <Line text={card.org} max={246} size={22} spacing={0.06} style={{ marginTop: 4 }} />
      </At>
      {hint ? (
        <At left={36} top={332} color={GOLD} fontFamily="JostBold">
          <Line text="S C A N" max={200} size={20} spacing={0.04} />
        </At>
      ) : null}
    </At>
  );
}

/** 灰色版文字旁的暖黃線、菱形與箭頭 */
const grayTrim = (landscape: boolean, scan: boolean) =>
  landscape
    ? `<rect x="36" y="212" width="48" height="4" fill="${GOLD}"/>${diamond(97, 214, 7, W)}` +
      (scan ? `<rect x="128" y="343" width="156" height="3" fill="${GOLD}"/><path d="M282 338L292 344.500L282 351Z" fill="${GOLD}"/>` : "")
    : `<rect x="150" y="625" width="76" height="4" fill="${GOLD}"/>${diamond(240, 627, 7, W)}<rect x="254" y="625" width="76" height="4" fill="${GOLD}"/>` +
      (scan ? `<path d="M233 492L240 484L247 492Z" fill="${GOLD}"/>` : "");

/** 文字邊緣的過渡色會被轉成紫、藍雜點，先把每個像素歸到這款用到的幾個顏色 */
export async function snap(png: Buffer, colors: string[]): Promise<Buffer> {
  const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const set = colors.map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));
  for (let i = 0; i < data.length; i += 3) {
    let best = set[0];
    let min = Infinity;
    for (const c of set) {
      const d = (c[0] - data[i]) ** 2 + (c[1] - data[i + 1]) ** 2 + (c[2] - data[i + 2]) ** 2;
      if (d < min) [min, best] = [d, c];
    }
    data.set(best, i);
  }
  return sharp(data, { raw: { width: info.width, height: info.height, channels: 3 } }).png().toBuffer();
}

export async function renderMagic(card: CardData, id: MagicTemplateId): Promise<Buffer> {
  const landscape = isLandscape(id);
  const [w, h] = landscape ? [720, 480] : [480, 720];
  const gray = id.endsWith("-gray");
  const kind = qrKind(card.line);
  const hint = kind === "LINE" ? "掃描加 LINE" : kind ? "掃描開啟網站" : "";

  const drawing = gray
    ? grayCircle(w, h, landscape ? 525 : 240, landscape ? 240 : 247) + grayTrim(landscape, !!kind)
    : beigeCircle(landscape ? 495 : 240, landscape ? 240 : 242);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${drawing}</svg>`;
  const body: ReactNode = gray
    ? landscape ? grayLandscape(card, hint) : grayPortrait(card, hint)
    : landscape ? beigeLandscape(card, hint) : beigePortrait(card, hint);

  const img = new ImageResponse(
    (
      <div style={{ display: "flex", position: "relative", width: w, height: h, background: gray ? GRAY : BEIGE, overflow: "hidden" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`} width={w} height={h} style={{ position: "absolute", left: 0, top: 0 }} alt="" />
        {body}
      </div>
    ),
    { width: w, height: h, fonts: await loadFonts(`${Object.values(card).join("")}掃描加開啟網站→　`) },
  );
  return snap(Buffer.from(await img.arrayBuffer()), gray ? [GRAY, W, GOLD, K] : [BEIGE, K, W]);
}
