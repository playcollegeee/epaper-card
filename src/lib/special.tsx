// 特殊款（3.7 吋）：跟魔法陣同一個概念，QR 是畫面的主角（星盤中心、花窗中心、寶藏位置……）
//   只放姓名、職稱、公司；每個主題配色固定，不隨主題色改變
//   圖都是程式畫的 SVG，亂數種子固定；顏色只用 epd.ts 調色盤裡的值

import { ImageResponse } from "next/og";
import type { ReactElement } from "react";
import type { CardData } from "./card";
import { seeded } from "./ink";
import { Core, on, snap } from "./magic";
import { isLandscape, type SpecialTemplateId } from "./panels";
import { At, Line, loadFonts } from "./studio";

const K = "#121635";
const W = "#ffffff";
const RED = "#bf2e23";
const BLUE = "#3a6dde";
const GREEN = "#689289";
const GOLD = "#ffc74e"; // 紅黃交錯
const NIGHT = "#455294"; // 黑藍交錯
const TEAL = "#6189b2"; // 藍綠交錯
const SAGE = "#d3dbc1"; // 綠白交錯
const SKY = "#99b4ff"; // 藍白交錯

const SERIF = "Garamond, Song, Hei";
const KAI = "Garamond, Kai, Hei";

type Scene = { w: number; h: number; cx: number; cy: number; land: boolean };
type Theme = {
  bg: string;
  colors: string[]; // 這款用到的所有顏色（文字邊緣會歸到這些顏色）
  draw: (s: Scene) => string;
  text: { font: string; ink: string; rule: string };
  layout?: (card: CardData, land: boolean) => ReactElement; // 不用共用排版的款式
};

const circle = (x: number | string, y: number | string, r: number, attr: string) => `<circle cx="${x}" cy="${y}" r="${r}" ${attr}/>`;
const stroke = (c: string, w: number) => `fill="none" stroke="${c}" stroke-width="${w}"`;
const fill = (c: string) => `fill="${c}" stroke="none"`;

/** 扇形磚：半徑 r1～r2、角度 a～b */
const cell = (cx: number, cy: number, r1: number, r2: number, a: number, b: number) =>
  `M${on(cx, cy, r2, a)}A${r2} ${r2} 0 0 1 ${on(cx, cy, r2, b)}L${on(cx, cy, r1, b)}A${r1} ${r1} 0 0 0 ${on(cx, cy, r1, a)}Z`;

/** 四角星 */
const spark = (x: number, y: number, r: number, c: string) => {
  const q = r * 0.16;
  return `<path d="M${x} ${y - r}L${x + q} ${y - q}L${x + r} ${y}L${x + q} ${y + q}L${x} ${y + r}L${x - q} ${y + q}L${x - r} ${y}L${x - q} ${y - q}Z" ${fill(c)}/>`;
};

/** 月相：p 從 0（新月）經 0.5（滿月）回到 1 */
function moon(x: number, y: number, r: number, p: number, lit: string, dark: string): string {
  const k = Math.cos(2 * Math.PI * p) * r;
  const wax = p <= 0.5;
  const d = `M0 ${-r}A${r} ${r} 0 0 1 0 ${r}A${Math.abs(k).toFixed(2)} ${r} 0 0 ${k > 0 ? 0 : 1} 0 ${-r}Z`;
  return `<g transform="translate(${x} ${y})${wax ? "" : " scale(-1 1)"}">${circle(0, 0, r, `fill="${dark}" stroke="${lit}" stroke-width="2"`)}${p === 0 ? "" : `<path d="${d}" ${fill(lit)}/>`}</g>`;
}

/** 星象盤：夜空、八個月相、日芒 */
function star({ w, h, cx, cy, land }: Scene): string {
  const r = seeded(18);
  let g = "";
  for (let i = 0; i < 150; i++) {
    const x = Math.round(r() * w);
    const y = Math.round(r() * h);
    const size = r();
    if (Math.hypot(x - cx, y - cy) < 236) continue;
    if (land ? x < 290 && y > 120 && y < 372 : y > 486 && y < 690 && x > 40 && x < 440) continue; // 讓開文字
    g += size > 0.93 ? spark(x, y, 9, GOLD) : circle(x, y, size > 0.6 ? 2 : 1.3, fill(W));
  }
  if (land) {
    // 北斗七星
    const dipper = [[42, 62], [84, 48], [120, 58], [156, 70], [166, 102], [214, 98], [222, 60]];
    g += `<path d="M${dipper.join("L")}L156 70" ${stroke(SKY, 2)}/>` + dipper.map(([x, y]) => circle(x, y, 4, fill(W))).join("");
  }
  const ring = (q: number, sw: number, c = W) => circle(cx, cy, q, stroke(c, sw));
  g += circle(cx, cy, 228, fill(K)) + ring(226, 4, GOLD) + ring(218, 2) + ring(180, 2) + ring(150, 3, GOLD);
  for (let d = 0; d < 360; d += 5) if (d % 45 > 5 && d % 45 < 40) g += `<path d="M${on(cx, cy, 218, d)}L${on(cx, cy, d % 15 === 0 ? 204 : 210, d)}" ${stroke(W, 2)}/>`;
  for (let i = 0; i < 8; i++) {
    const [x, y] = on(cx, cy, 199, i * 45).map(Number);
    g += moon(x, y, 13, i / 8, W, K);
  }
  for (let i = 0; i < 24; i++) {
    const d = i * 15;
    const long = i % 2 === 0;
    g += `<path d="M${on(cx, cy, 151, d - 4.5)}L${on(cx, cy, long ? 176 : 166, d)}L${on(cx, cy, 151, d + 4.5)}Z" ${fill(long ? GOLD : W)}/>`;
  }
  return g;
}

/** 玫瑰窗：教堂彩繪玻璃，黑線是鉛條 */
function rose({ w, h, cx, cy, land }: Scene): string {
  const lead = `stroke="${K}" stroke-width="5"`;
  let g = "";
  // 圓窗外的菱形玻璃
  const [x0, x1, y1] = land ? [284, w, h] : [0, w, 484];
  for (let y = 0, j = 0; y <= y1 + 30; y += 30, j++)
    for (let x = x0 + (j % 2) * 24; x <= x1 + 24; x += 48)
      g += `<path d="M${x} ${y - 30}L${x + 24} ${y}L${x} ${y + 30}L${x - 24} ${y}Z" fill="${[NIGHT, TEAL, NIGHT, BLUE][(j + Math.floor(x / 48)) % 4]}" ${lead}/>`;
  g += land ? `<rect width="284" height="${h}" ${fill(K)}/>` : `<rect y="484" width="${w}" height="${h - 484}" ${fill(K)}/>`;
  g += circle(cx, cy, 232, fill(K));
  for (let i = 0; i < 12; i++) {
    const d = i * 30;
    g += `<path d="${cell(cx, cy, 184, 227, d + 1, d + 29)}" fill="${i % 2 ? BLUE : NIGHT}" ${lead}/>`;
    const [x, y] = on(cx, cy, 205, d + 15);
    g += circle(x, y, 17, `fill="${RED}" ${lead}`) + circle(x, y, 7, fill(GOLD));
    g += `<path d="${cell(cx, cy, 148, 184, d, d + 15)}" fill="${GOLD}" ${lead}/><path d="${cell(cx, cy, 148, 184, d + 15, d + 30)}" fill="${GREEN}" ${lead}/>`;
    // 花瓣
    g += `<path d="M${on(cx, cy, 100, d)}Q${on(cx, cy, 150, d - 13)} ${on(cx, cy, 180, d)}Q${on(cx, cy, 150, d + 13)} ${on(cx, cy, 100, d)}Z" fill="${RED}" ${lead}/>`;
  }
  for (let i = 0; i < 8; i++) g += `<path d="M${cx} ${cy}L${on(cx, cy, 147, i * 45)}A147 147 0 0 1 ${on(cx, cy, 147, i * 45 + 45)}Z" fill="${i % 2 ? SKY : BLUE}" ${lead}/>`;
  return g + `<rect x="${cx - 105}" y="${cy - 105}" width="210" height="210" ${fill(K)}/>`;
}

/** 藏寶圖：QR 就是寶藏的位置 */
function map({ w, h, cx, cy, land }: Scene): string {
  const r = seeded(40);
  let g = "";
  // 海浪
  for (let y = 44; y < (land ? h - 30 : 480); y += 34)
    for (let x = (land ? 300 : 40) + ((y / 34) % 2) * 26; x < w - 64; x += 58) {
      const ox = Math.round(x + r() * 12);
      g += `<path d="M${ox} ${y}q6 -8 12 0q6 8 12 0" ${stroke(TEAL, 2.4)}/>`;
    }
  // 島：幾個正弦疊出不規則海岸
  const coast = (k: number) => {
    let d = "";
    for (let a = 0; a < 360; a += 4) {
      const t = (a * Math.PI) / 180;
      const q = 178 + 11 * Math.sin(3 * t + 1) + 8 * Math.sin(5 * t + 2) + 5 * Math.sin(11 * t) + 3 * Math.sin(17 * t + 1) + k;
      d += `${a ? "L" : "M"}${on(cx, cy, q, a)}`;
    }
    return `${d}Z`;
  };
  g += `<path d="${coast(22)}" fill="${W}" stroke="${TEAL}" stroke-width="2" stroke-dasharray="7 6"/><path d="${coast(11)}" ${stroke(TEAL, 2)}/><path d="${coast(0)}" fill="${SAGE}" stroke="${K}" stroke-width="4" stroke-linejoin="round"/>`;
  const peak = (x: number, y: number, s: number) =>
    `<path d="M${x - s} ${y}L${x} ${y - s * 1.25}L${x + s} ${y}" fill="${W}" stroke="${K}" stroke-width="3" stroke-linejoin="round"/><path d="M${x} ${y - s * 1.25}L${x + s} ${y}L${x + s * 0.2} ${y}L${x + s * 0.3} ${y - s * 0.5}Z" ${fill(K)}/>`;
  const tree = (x: number, y: number) => `<path d="M${x} ${y}V${y - 8}" ${stroke(K, 3)}/><path d="M${x - 9} ${y - 7}L${x} ${y - 28}L${x + 9} ${y - 7}Z" fill="${GREEN}" stroke="${K}" stroke-width="2.4" stroke-linejoin="round"/>`;
  g += peak(cx - 58, cy - 118, 20) + peak(cx - 24, cy - 114, 26) + peak(cx + 12, cy - 118, 18);
  for (const [x, y] of [[60, -116], [82, -106], [122, -40], [136, -14], [124, 14], [-60, 146], [-38, 154], [-14, 146]]) g += tree(cx + x, cy + y);
  // 路線：從羅盤走到寶藏
  g += `<path d="${land ? "M262 408C300 430 352 440 372 398S338 330 356 292S352 250 388 246" : "M390 542C388 502 352 500 330 470S356 412 318 398S290 372 288 350"}" ${stroke(RED, 5)} stroke-dasharray="13 9"/>`;
  // 羅盤
  const [rx, ry] = land ? [212, 404] : [390, 600];
  g += circle(rx, ry, 41, `fill="${W}" stroke="${K}" stroke-width="3"`) + circle(rx, ry, 34, stroke(K, 1.6));
  for (let i = 0; i < 8; i++) {
    const d = [45, 135, 225, 315, 0, 90, 180, 270][i];
    const L = i < 4 ? 25 : 48;
    g += `<path d="M${rx} ${ry}L${on(rx, ry, 9, d - 45)}L${on(rx, ry, L, d)}Z" fill="${d === 0 ? RED : K}" stroke="${K}" stroke-width="1.5"/><path d="M${rx} ${ry}L${on(rx, ry, 9, d + 45)}L${on(rx, ry, L, d)}Z" fill="${W}" stroke="${K}" stroke-width="1.5"/>`;
  }
  // 地圖邊框的比例尺格
  g += `<rect x="9" y="9" width="${w - 18}" height="${h - 18}" ${stroke(K, 2)}/><rect x="19" y="19" width="${w - 38}" height="${h - 38}" ${stroke(K, 2)}/>`;
  const [nx, ny] = land ? [19, 13] : [13, 19]; // 奇數格，四個角才會對稱
  const [sx, sy] = [(w - 38) / nx, (h - 38) / ny];
  for (let i = 0; i < nx; i += 2) for (const y of [9, h - 19]) g += `<rect x="${19 + i * sx}" y="${y}" width="${sx}" height="10" ${fill(K)}/>`;
  for (let i = 0; i < ny; i += 2) for (const x of [9, w - 19]) g += `<rect x="${x}" y="${19 + i * sy}" width="10" height="${sy}" ${fill(K)}/>`;
  return g + `<rect x="${cx - 102}" y="${cy - 102}" width="204" height="204" rx="4" ${fill(K)}/>`;
}
function mapText(card: CardData, land: boolean) {
  const max = land ? 234 : 262;
  return (
    <At left={46} top={land ? 58 : 488} width={max + 4} height={land ? 240 : 186} justifyContent={land ? "flex-start" : "center"} fontFamily={KAI} color={K}>
      <Line text={card.org} max={max} size={22} spacing={0.06} />
      <Line text={card.name} max={max} size={70} spacing={0.08} style={{ marginTop: 10 }} />
      <At position="relative" width={64} height={5} background={RED} marginTop={8} marginBottom={12} />
      <Line text={card.title} max={max} size={27} spacing={0.08} />
    </At>
  );
}

const THEMES: Record<string, Theme> = {
  star: { bg: NIGHT, colors: [NIGHT, K, W, GOLD, SKY], draw: star, text: { font: SERIF, ink: W, rule: GOLD } },
  rose: { bg: K, colors: [K, W, RED, BLUE, GREEN, GOLD, NIGHT, TEAL, SKY], draw: rose, text: { font: SERIF, ink: W, rule: GOLD } },
  map: { bg: W, colors: [W, K, RED, GREEN, SAGE, TEAL], draw: map, layout: mapText, text: { font: KAI, ink: K, rule: RED } },
};

/** 共用排版：直式文字在下方置中，橫式在左邊垂直置中 */
function words(card: CardData, land: boolean, t: Theme["text"]) {
  const align = land ? "flex-start" : "center";
  const max = land ? 206 : 392;
  return (
    <At
      left={land ? 38 : 40}
      top={land ? 120 : 484}
      width={land ? 230 : 400}
      height={land ? 240 : 212}
      alignItems={align}
      justifyContent="center"
      fontFamily={t.font}
      color={t.ink}
    >
      <Line text={card.name} max={max} size={land ? 64 : 68} spacing={0.12} />
      <At position="relative" width={64} height={5} background={t.rule} marginTop={8} marginBottom={12} />
      <Line text={card.title} max={max} size={27} spacing={0.08} style={{ alignItems: align }} />
      <Line text={card.org} max={max} size={22} spacing={0.05} style={{ marginTop: 5, alignItems: align }} />
    </At>
  );
}

export async function renderSpecial(card: CardData, id: SpecialTemplateId): Promise<Buffer> {
  const land = isLandscape(id);
  const [w, h] = land ? [720, 480] : [480, 720];
  const t = THEMES[id.slice(2)];
  const s: Scene = { w, h, land, cx: land ? 486 : 240, cy: land ? 240 : 244 };
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${t.draw(s)}</svg>`;
  const img = new ImageResponse(
    (
      <div style={{ display: "flex", position: "relative", width: w, height: h, background: t.bg, overflow: "hidden" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`} width={w} height={h} style={{ position: "absolute", left: 0, top: 0 }} alt="" />
        <Core card={card} cx={s.cx} cy={s.cy} box={194} px={190} />
        {t.layout ? t.layout(card, land) : words(card, land, t.text)}
      </div>
    ),
    { width: w, height: h, fonts: await loadFonts(Object.values(card).join("")) },
  );
  return snap(Buffer.from(await img.arrayBuffer()), t.colors);
}
