// 特殊款（3.7 吋）：跟魔法陣同一個概念，QR 是畫面的主角（晶片、花窗中心、寶藏位置……）
//   只放姓名、職稱、公司；每個主題配色固定，不隨主題色改變
//   圖都是程式畫的 SVG，亂數種子固定；顏色只用 epd.ts 調色盤裡的值

import { ImageResponse } from "next/og";
import type { ReactElement } from "react";
import type { CardData } from "./card";
import { seeded } from "./ink";
import { Core, diamond, on, snap } from "./magic";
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
const WINE = "#75282f"; // 黑紅交錯

const SERIF = "Garamond, Song, Hei";
const KAI = "Garamond, Kai, Hei";
const SANS = "Jost, Hei";
const BOLD = "JostBold, HeiBlack, Hei";
const MONO = "Barlow, Hei";

type Scene = { w: number; h: number; cx: number; cy: number; land: boolean };
type Theme = {
  bg: string;
  colors: string[]; // 這款用到的所有顏色（文字邊緣會歸到這些顏色）
  draw: (s: Scene) => string;
  text: { font: string; name?: string; ink: string; rule: string };
  cy?: number; // 直式 QR 中心高度
  extra?: (s: Scene) => ReactElement; // 需要文字的裝飾
  layout?: (card: CardData) => ReactElement; // 不用共用排版的款式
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

/** 電路晶片：QR 是晶片，走線往外連到板邊 */
function chip({ w, h, cx, cy, land }: Scene): string {
  const r = seeded(9);
  let traces = "";
  let vias = "";
  let pins = "";
  // 四邊可用的長度（從中心算起）：靠文字那側提早收在導通孔
  const reach = [cy + 6, w - cx + 6, land ? h - cy + 6 : 236, land ? 216 : cx + 6];
  for (let side = 0; side < 4; side++) {
    for (let i = 0; i < 12; i++) {
      const o = -104.5 + i * 19;
      const bend = 146 + (105 - Math.abs(o)) * 0.22;
      const shift = o * 0.42;
      const open = (side === 2 && !land) || (side === 3 && land);
      const end = open ? reach[side] - r() * 26 : r() < 0.3 ? Math.min(reach[side], bend + Math.abs(shift) + 14 + r() * 20) : reach[side];
      const via = end < reach[side] || open;
      const turn = `transform="translate(${cx} ${cy}) rotate(${side * 90})"`;
      const stop = Math.max(end, bend + Math.abs(shift) + 6);
      traces += `<path ${turn} d="M${o} -126V${-bend}L${o + shift} ${-(bend + Math.abs(shift))}V${-stop}" ${stroke(SAGE, 3)}/>`;
      if (via) vias += `<circle ${turn} cx="${o + shift}" cy="${-stop}" r="5" fill="${GREEN}" stroke="${GOLD}" stroke-width="4"/>`;
      pins += `<rect ${turn} x="${o - 5}" y="-139" width="10" height="17" ${fill(GOLD)}/>`;
    }
  }
  const holes = [[26, 26], [w - 26, 26], [26, h - 26], [w - 26, h - 26]]
    .map(([x, y]) => circle(x, y, 17, fill(GREEN)) + circle(x, y, 10, `fill="${W}" stroke="${GOLD}" stroke-width="5"`))
    .join("");
  return (
    traces + vias + holes + pins +
    `<rect x="${cx - 126}" y="${cy - 126}" width="252" height="252" rx="10" ${fill(K)}/>` +
    circle(cx - 111, cy - 111, 5, fill(GOLD)) +
    `<rect x="${cx - 104}" y="${cy - 104}" width="208" height="208" ${stroke(GREEN, 2)}/>`
  );
}

// 夏至在上、冬至在下，順時針一年
const TERMS = "夏至小暑大暑立秋處暑白露秋分寒露霜降立冬小雪大雪冬至小寒大寒立春雨水驚蟄春分清明穀雨立夏小滿芒種";

/** 節氣輪：二十四節氣排成一圈，內圈七十二刻是七十二候 */
function term({ w, h, cx, cy }: Scene): string {
  const ring = (q: number, sw: number) => circle(cx, cy, q, stroke(RED, sw));
  let g = `<rect x="12" y="12" width="${w - 24}" height="${h - 24}" ${stroke(RED, 2)}/>` + circle(cx, cy, 226, fill(W));
  g += ring(222, 5) + ring(213, 2) + ring(171, 2) + ring(155, 4);
  for (let i = 0; i < 24; i++) {
    const d = i * 15;
    if (i % 6 === 0) g += `<path d="${cell(cx, cy, 172, 212, d - 7.5, d + 7.5)}" ${fill(RED)}/>`;
    g += `<path d="M${on(cx, cy, 171, d + 7.5)}L${on(cx, cy, 213, d + 7.5)}" ${stroke(RED, 2)}/>`;
  }
  for (let d = 0; d < 360; d += 5) g += `<path d="M${on(cx, cy, 171, d + 2.5)}L${on(cx, cy, 163, d + 2.5)}" ${stroke(RED, 2)}/>`;
  for (let d = 0; d < 360; d += 90) g += circle(...on(cx, cy, 126, d), 19, fill(RED));
  // 四角小花
  for (let d = 45; d < 360; d += 90) g += diamond(...(on(cx, cy, 143, d).map(Number) as [number, number]), 5, RED);
  return g;
}
function termText({ cx, cy }: Scene) {
  const put = (text: string, r: number, d: number, size: number, color: string) => {
    const [x, y] = on(cx, cy, r, d).map(Number);
    return (
      <At key={`${text}${d}`} left={x - 30} top={y - 15} width={60} height={30} alignItems="center" justifyContent="center" fontSize={size} lineHeight={1} color={color} transform={`rotate(${d}deg)`}>
        {text}
      </At>
    );
  };
  return (
    <At left={0} top={0} width={720} height={720} fontFamily="Kai">
      {Array.from({ length: 24 }, (_, i) => put(TERMS.slice(i * 2, i * 2 + 2), 192, i * 15, 21, i % 6 === 0 ? W : K))}
      {[..."夏秋冬春"].map((s, i) => put(s, 126, i * 90, 25, W))}
    </At>
  );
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

/** 齒輪外形：n 齒、節圓半徑 r */
function gear(x: number, y: number, n: number, r: number, phase: number): string {
  const step = 360 / n;
  let d = "";
  for (let i = 0; i < n; i++) {
    const c = phase + i * step;
    d += `${i ? "L" : "M"}${on(x, y, r - 10, c - step * 0.29)}L${on(x, y, r + 9, c - step * 0.15)}L${on(x, y, r + 9, c + step * 0.15)}L${on(x, y, r - 10, c + step * 0.29)}`;
  }
  return `${d}Z`;
}
/** 齒輪：大齒輪包住 QR，角落的小齒輪跟它咬合 */
function gears({ cx, cy, land }: Scene): string {
  const N = 32;
  const R = 210;
  const n = 14;
  const r = (R * n) / N;
  let g = "";
  const around = land ? [45, 135, 225, 315] : [45, 315];
  around.forEach((a, i) => {
    const [x, y] = on(cx, cy, R + r, a).map(Number);
    // 對齒：大齒輪在接觸點的齒位，小齒輪要剛好相反
    const p = a / (360 / N);
    const phase = a + 180 - (360 / n) * (0.5 - p);
    const body = i % 2 ? RED : W;
    g += `<path d="${gear(x, y, n, r, phase)}" fill="${body}" stroke="${K}" stroke-width="4" stroke-linejoin="round"/>`;
    g += circle(x, y, 60, stroke(K, 3));
    for (let k = 0; k < 5; k++) g += circle(...on(x, y, 40, phase + k * 72), 13, `fill="${GOLD}" stroke="${K}" stroke-width="3"`);
    g += circle(x, y, 14, fill(K)) + circle(x, y, 5, fill(GOLD));
  });
  g += `<path d="${gear(cx, cy, N, R, 0)}" ${fill(K)}/>` + circle(cx, cy, 190, stroke(GOLD, 3)) + circle(cx, cy, 154, fill(GOLD)) + circle(cx, cy, 146, stroke(K, 3));
  for (let i = 0; i < 16; i++) {
    const [x, y] = on(cx, cy, 172, i * 22.5);
    g += circle(x, y, i % 4 === 0 ? 11 : 6, fill(GOLD));
    if (i % 4 === 0) g += circle(x, y, 5, fill(K));
  }
  return g + `<rect x="${cx - 103}" y="${cy - 103}" width="206" height="206" rx="6" ${fill(K)}/>`;
}

/** 塔羅牌：上方是發光的眼睛，月相排在 QR 兩側，名字寫在金色飄帶上 */
function tarot({ w, h, cx, cy }: Scene): string {
  let g = `<defs><clipPath id="in"><rect x="28" y="28" width="${w - 56}" height="460"/></clipPath></defs>`;
  const ey = 92;
  let rays = "";
  for (let i = 0; i < 48; i++) {
    const d = i * 7.5;
    if (i % 2) rays += `<path d="M${on(cx, ey, 52, d)}L${on(cx, ey, 620, d)}" ${stroke(W, 1.6)} stroke-dasharray="${i % 4 === 1 ? "none" : "2 9"}"/>`;
    else rays += `<path d="M${on(cx, ey, 47, d - 3)}L${on(cx, ey, i % 4 ? 62 : 78, d)}L${on(cx, ey, 47, d + 3)}Z" ${fill(GOLD)}/>`;
  }
  g += `<g clip-path="url(#in)">${rays}</g>`;
  g += circle(cx, ey, 45, fill(GOLD)) + `<path d="M${cx - 35} ${ey}Q${cx} ${ey - 35} ${cx + 35} ${ey}Q${cx} ${ey + 35} ${cx - 35} ${ey}Z" fill="${W}" stroke="${K}" stroke-width="3"/>`;
  g += circle(cx, ey, 13, fill(K)) + circle(cx + 4, ey - 4, 4, fill(W));
  g += `<rect x="${cx - 111}" y="${cy - 111}" width="222" height="222" fill="${WINE}" stroke="${GOLD}" stroke-width="5"/>`;
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) g += circle(cx + sx * 111, cy + sy * 111, 13, `fill="${WINE}" stroke="${GOLD}" stroke-width="4"`) + diamond(cx + sx * 111, cy + sy * 111, 7, W);
  for (const sx of [-1, 1]) {
    const x = cx + sx * 163;
    [0.13, 0.25, 0.5, 0.75, 0.87].forEach((p, i) => {
      const y = cy - 88 + i * 44;
      g += circle(x, y, i === 2 ? 25 : 19, fill(WINE)) + moon(x, y, i === 2 ? 20 : 14, sx > 0 ? p : 1 - p, W, WINE);
    });
  }
  // 飄帶
  const by = 500;
  g += `<path d="M34 ${by + 22}H92V${by + 86}H34L52 ${by + 54}Z M${w - 34} ${by + 22}H${w - 92}V${by + 86}H${w - 34}L${w - 52} ${by + 54}Z" fill="${RED}" stroke="${K}" stroke-width="3"/>`;
  g += `<rect x="66" y="${by}" width="${w - 132}" height="76" fill="${GOLD}" stroke="${K}" stroke-width="3"/>`;
  // 外框
  g += `<rect x="13" y="13" width="${w - 26}" height="${h - 26}" rx="12" ${stroke(GOLD, 5)}/><rect x="24" y="24" width="${w - 48}" height="${h - 48}" rx="5" ${stroke(W, 2)}/>`;
  for (const x of [46, w - 46]) g += spark(x, 48, 14, GOLD) + spark(x, h - 48, 14, GOLD);
  return g;
}
function tarotText(card: CardData) {
  return (
    <At left={0} top={0} width={480} height={720} fontFamily={SERIF} color={W}>
      <At left={76} top={500} width={328} height={76} alignItems="center" justifyContent="center" color={K}>
        <Line text={card.name} max={308} size={52} spacing={0.18} />
      </At>
      <At left={70} top={584} width={340} height={96} alignItems="center" justifyContent="center">
        <Line text={card.title} max={330} size={27} spacing={0.12} style={{ alignItems: "center" }} />
        <Line text={card.org} max={330} size={21} spacing={0.06} style={{ marginTop: 4, alignItems: "center" }} />
      </At>
    </At>
  );
}

/** 藏寶圖：QR 就是寶藏的位置 */
function map({ w, h, cx, cy }: Scene): string {
  const r = seeded(40);
  let g = "";
  // 海浪
  for (let y = 44; y < h - 30; y += 34)
    for (let x = 300 + ((y / 34) % 2) * 26; x < w - 64; x += 58) {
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
  // 路線：從左下的船位走到寶藏
  g += `<path d="M262 408C300 430 352 440 372 398S338 330 356 292S352 250 388 246" ${stroke(RED, 5)} stroke-dasharray="13 9"/>`;
  // 羅盤
  const [rx, ry] = [212, 404];
  g += circle(rx, ry, 41, `fill="${W}" stroke="${K}" stroke-width="3"`) + circle(rx, ry, 34, stroke(K, 1.6));
  for (let i = 0; i < 8; i++) {
    const d = [45, 135, 225, 315, 0, 90, 180, 270][i];
    const L = i < 4 ? 25 : 48;
    g += `<path d="M${rx} ${ry}L${on(rx, ry, 9, d - 45)}L${on(rx, ry, L, d)}Z" fill="${d === 0 ? RED : K}" stroke="${K}" stroke-width="1.5"/><path d="M${rx} ${ry}L${on(rx, ry, 9, d + 45)}L${on(rx, ry, L, d)}Z" fill="${W}" stroke="${K}" stroke-width="1.5"/>`;
  }
  // 地圖邊框的比例尺格
  g += `<rect x="9" y="9" width="${w - 18}" height="${h - 18}" ${stroke(K, 2)}/><rect x="19" y="19" width="${w - 38}" height="${h - 38}" ${stroke(K, 2)}/>`;
  for (let i = 0; i < 19; i += 2) g += `<rect x="${19 + (i * 682) / 19}" y="9" width="${682 / 19}" height="10" ${fill(K)}/><rect x="${19 + (i * 682) / 19}" y="${h - 19}" width="${682 / 19}" height="10" ${fill(K)}/>`;
  for (let i = 0; i < 13; i += 2) g += `<rect x="9" y="${19 + (i * 442) / 13}" width="10" height="${442 / 13}" ${fill(K)}/><rect x="${w - 19}" y="${19 + (i * 442) / 13}" width="10" height="${442 / 13}" ${fill(K)}/>`;
  return g + `<rect x="${cx - 102}" y="${cy - 102}" width="204" height="204" rx="4" ${fill(K)}/>`;
}
function mapText(card: CardData) {
  return (
    <At left={46} top={58} width={238} fontFamily={KAI} color={K}>
      <Line text={card.org} max={234} size={22} spacing={0.06} />
      <Line text={card.name} max={234} size={70} spacing={0.08} style={{ marginTop: 10 }} />
      <At position="relative" width={64} height={5} background={RED} marginTop={8} marginBottom={12} />
      <Line text={card.title} max={234} size={27} spacing={0.08} />
    </At>
  );
}

const THEMES: Record<string, Theme> = {
  star: { bg: NIGHT, colors: [NIGHT, K, W, GOLD, SKY], draw: star, text: { font: SERIF, ink: W, rule: GOLD } },
  chip: { bg: GREEN, colors: [GREEN, K, W, GOLD, SAGE], draw: chip, text: { font: MONO, name: BOLD, ink: W, rule: GOLD } },
  term: { bg: W, colors: [W, K, RED], draw: term, extra: termText, text: { font: KAI, ink: K, rule: RED } },
  rose: { bg: K, colors: [K, W, RED, BLUE, GREEN, GOLD, NIGHT, TEAL, SKY], draw: rose, text: { font: SERIF, ink: W, rule: GOLD } },
  gear: { bg: GOLD, colors: [GOLD, K, W, RED], draw: gears, text: { font: SANS, name: BOLD, ink: K, rule: RED } },
  tarot: { bg: WINE, colors: [WINE, K, W, RED, GOLD], draw: tarot, layout: tarotText, cy: 332, text: { font: SERIF, ink: W, rule: GOLD } },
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
      <Line text={card.name} max={max} size={land ? 64 : 68} spacing={0.12} style={{ fontFamily: t.name ?? t.font }} />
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
  const s: Scene = { w, h, land, cx: land ? 486 : 240, cy: land ? 240 : (t.cy ?? 244) };
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${t.draw(s)}</svg>`;
  const img = new ImageResponse(
    (
      <div style={{ display: "flex", position: "relative", width: w, height: h, background: t.bg, overflow: "hidden" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`} width={w} height={h} style={{ position: "absolute", left: 0, top: 0 }} alt="" />
        {t.extra?.(s)}
        <Core card={card} cx={s.cx} cy={s.cy} box={194} px={190} />
        {t.layout ? t.layout(card) : words(card, land, t.text)}
      </div>
    ),
    { width: w, height: h, fonts: await loadFonts(`${Object.values(card).join("")}${t.extra ? TERMS : ""}`) },
  );
  return snap(Buffer.from(await img.arrayBuffer()), t.colors);
}
