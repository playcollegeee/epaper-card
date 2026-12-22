// 質感款版型的插畫：全部用程式畫（沒有圖檔、沒有授權問題），交給 ink.ts 疊印
import { seeded, printLayers, type Ink, type Layer } from "./ink";
import type { AccentId, StudioTemplateId } from "./panels";

// 主題色對應的主墨與搭配墨（搭配色挑疊起來好看的）
const MAIN: Record<AccentId, Ink> = { blue: 5, red: 3, green: 6, yellow: 2, black: 0 };
const PAIR: Record<AccentId, Ink> = { blue: 3, red: 2, green: 2, yellow: 3, black: 3 };

const f = (n: number) => n.toFixed(1);
const gray = (d: number) => {
  const v = Math.round(Math.max(0, Math.min(1, d)) * 255);
  return `rgb(${v},${v},${v})`;
};
/** 漸層：stops 是 [位置, 墨的濃度] */
const stops = (list: [number, number][]) =>
  list.map(([o, d]) => `<stop offset="${o}" stop-color="${gray(d)}"/>`).join("");
const linear = (id: string, y1: number, y2: number, list: [number, number][]) =>
  `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${y1}" y2="${y2}">${stops(list)}</linearGradient>`;

/** 很淡的黃色細點，讓白底有一點紙的暖度 */
const paper = (w: number, h: number, d = 0.09): Layer => ({
  ink: 2,
  svg: `<rect width="${w}" height="${h}" fill="${gray(d)}"/>`,
});

/** 平滑的一維起伏 */
function noise1(seed: number) {
  const r = seeded(seed);
  const v = Array.from({ length: 256 }, () => r());
  return (x: number) => {
    const i = Math.floor(x);
    const t = x - i;
    const s = t * t * (3 - 2 * t);
    return v[i & 255] * (1 - s) + v[(i + 1) & 255] * s;
  };
}

/** 平滑的二維起伏 */
function noise2(seed: number) {
  const r = seeded(seed);
  const v = Array.from({ length: 1024 }, () => r());
  const at = (x: number, y: number) => v[((x & 31) + (y & 31) * 32) & 1023];
  return (x: number, y: number) => {
    const i = Math.floor(x);
    const j = Math.floor(y);
    const sx = (x - i) ** 2 * (3 - 2 * (x - i));
    const sy = (y - j) ** 2 * (3 - 2 * (y - j));
    return (
      (at(i, j) * (1 - sx) + at(i + 1, j) * sx) * (1 - sy) + (at(i, j + 1) * (1 - sx) + at(i + 1, j + 1) * sx) * sy
    );
  };
}

/** 遠山：四層山稜由遠到近，山腳化成霧 */
function ink(a: AccentId): Layer[] {
  const ridge = (id: number, base: number, amp: number, freq: number, top: number, fade: number) => {
    const n = noise1(id * 17 + 3);
    let d = `M0 720`;
    let min = 720;
    for (let x = 0; x <= 480; x += 3) {
      const u = (x / 480) * freq;
      let y = 0;
      let k = 0.62;
      for (let o = 1; o <= 32; o *= 2) {
        y += (1 - Math.abs(2 * n(u * o + o * 7) - 1)) * k;
        k *= 0.44;
      }
      const py = base - amp * y;
      min = Math.min(min, py);
      d += `L${x} ${f(py)}`;
    }
    return `<defs>${linear(`r${id}`, min, min + fade, [[0, top], [0.35, top * 0.72], [1, 0]])}</defs><path d="${d}L480 720Z" fill="url(#r${id})"/>`;
  };
  return [
    paper(480, 720, 0.08),
    {
      ink: a === "black" ? 3 : MAIN[a],
      svg: `<defs>${linear("s", 70, 210, [[0, 1], [0.45, 1], [1, 0.45]])}</defs><circle cx="132" cy="140" r="64" fill="url(#s)"/>`,
    },
    {
      ink: 0,
      svg:
        `<g transform="translate(0 -20)">` +
        ridge(1, 456, 120, 2.2, 0.22, 130) +
        ridge(2, 492, 130, 2.6, 0.42, 140) +
        ridge(5, 532, 130, 2.1, 0.72, 140) +
        ridge(9, 566, 100, 2.8, 0.97, 112) +
        `</g>`,
    },
  ];
}

/** 雕版花紋：鈔票、證書上那種連續曲線編成的花 */
function rosette(a: AccentId): Layer[] {
  const cx = 240;
  const cy = 214;
  const curve = (r: number, amp: number, k: number, phase: number) => {
    let d = "";
    for (let i = 0; i <= 1440; i++) {
      const t = (i / 1440) * Math.PI * 2;
      const q = r + amp * Math.sin(k * t + phase);
      d += `${i ? "L" : "M"}${f(cx + q * Math.cos(t))} ${f(cy + q * Math.sin(t))}`;
    }
    return `<path d="${d}Z"/>`;
  };
  let outer = "";
  let inner = "";
  for (let i = 0; i < 10; i++) outer += curve(143, 27, 12, (i / 10) * Math.PI * 2);
  for (let i = 0; i < 7; i++) inner += curve(94, 17, 18, (i / 7) * Math.PI * 2);
  const rings = [174, 179, 114, 73, 68].map((r) => `<circle cx="${cx}" cy="${cy}" r="${r}"/>`).join("");
  const g = (s: string, w: number) => `<g fill="none" stroke="#fff" stroke-width="${w}">${s}</g>`;
  return [
    paper(480, 720, 0.07),
    { ink: 1, svg: `<circle cx="${cx}" cy="${cy}" r="68" fill="#fff"/>` },
    // 黃色細線在白底看不清楚，先鋪一層黑線稿
    { ink: a === "yellow" ? 0 : MAIN[a], line: true, svg: g(outer + rings, 1.5) },
    { ink: a === "yellow" ? 3 : a === "black" ? 3 : 0, line: true, svg: g(inner, 1.4) },
  ];
}

/** 疊色印刷：兩色大圖形交疊，重疊處混出第三色 */
function riso(a: AccentId): Layer[] {
  let bars = "";
  for (let i = 0; i < 9; i++) bars += `<rect x="330" y="${40 + i * 13}" width="110" height="5" fill="#fff"/>`;
  return [
    {
      ink: PAIR[a],
      svg: `<defs>${linear("a", 150, 430, [[0, 1], [0.5, 0.9], [1, 0.25]])}</defs><path d="M188 430V282a126 126 0 0 1 252 0V430Z" fill="url(#a)"/>`,
    },
    {
      ink: MAIN[a],
      svg: `<defs><linearGradient id="b" gradientUnits="userSpaceOnUse" x1="70" y1="50" x2="300" y2="330">${stops([[0, 1], [0.42, 0.95], [1, 0.4]])}</linearGradient></defs><circle cx="180" cy="190" r="140" fill="url(#b)"/>`,
    },
    { ink: 0, line: true, svg: bars + `<circle cx="60" cy="408" r="22" fill="#fff"/>` },
  ];
}

/** 枝葉：三枝葉片從右上垂下，有實心、有細點、有線描 */
function leaf(a: AccentId): Layer[] {
  const solid: string[] = [];
  const soft: string[] = [];
  const lines: string[] = [];
  const veins: string[] = [];
  const r = seeded(21);
  const blade = (x: number, y: number, ang: number, len: number, fat: number) => {
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    const p = (u: number, v: number) => `${f(x + u * c - v * s)} ${f(y + u * s + v * c)}`;
    const w = len * fat;
    let vein = `M${p(2, 0)}L${p(len * 0.94, 0)}`;
    for (let k = 0.2; k < 0.8; k += 0.15)
      vein += `M${p(len * k, 0)}L${p(len * (k + 0.15), w * 0.56 * Math.sin(Math.PI * (k + 0.1)))}M${p(len * k, 0)}L${p(len * (k + 0.15), -w * 0.56 * Math.sin(Math.PI * (k + 0.1)))}`;
    return {
      body: `M${p(0, 0)}C${p(len * 0.22, w * 0.9)} ${p(len * 0.68, w * 0.72)} ${p(len, 0)}C${p(len * 0.68, -w * 0.72)} ${p(len * 0.22, -w * 0.9)} ${p(0, 0)}Z`,
      vein,
    };
  };
  const branch = (p: number[], n: number, len: number, fat: number, kind: "solid" | "soft" | "line") => {
    const at = (t: number) => {
      const m = 1 - t;
      const q = (i: number) => m ** 3 * p[i] + 3 * m * m * t * p[i + 2] + 3 * m * t * t * p[i + 4] + t ** 3 * p[i + 6];
      return [q(0), q(1)];
    };
    lines.push(`M${p[0]} ${p[1]}C${p.slice(2).join(" ")}`);
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      const [x, y] = at(t);
      const [bx, by] = at(t - 0.02);
      const dir = Math.atan2(y - by, x - bx);
      const side = i === n ? 0 : i % 2 ? 1 : -1;
      const b = blade(x, y, dir + side * (0.82 + r() * 0.16), len * (1.12 - 0.45 * t) * (0.93 + r() * 0.14), fat);
      if (kind === "solid") {
        solid.push(b.body);
        veins.push(b.vein);
      } else if (kind === "soft") {
        soft.push(b.body);
        lines.push(b.vein.split("M").slice(0, 2).join("M"));
      } else lines.push(b.body, b.vein.split("M").slice(0, 2).join("M"));
    }
  };
  branch([500, 150, 420, 170, 330, 250, 300, 372], 9, 104, 0.36, "soft");
  branch([410, -20, 380, 80, 270, 130, 120, 176], 10, 112, 0.34, "solid");
  branch([500, 20, 470, 160, 440, 260, 432, 372], 9, 74, 0.26, "line");
  const main = MAIN[a];
  return [
    paper(480, 720, 0.1),
    { ink: main, svg: `<path d="${soft.join("")}" fill="${gray(main === 2 ? 0.7 : 0.36)}"/>` },
    { ink: 0, line: true, svg: `<path d="${lines.join("")}" fill="none" stroke="#fff" stroke-width="2"/>` },
    { ink: main, line: true, svg: `<path d="${solid.join("")}" fill="#fff" fill-rule="nonzero"/>` },
    { ink: main === 2 ? 0 : 1, line: true, svg: `<path d="${veins.join("")}" fill="none" stroke="#fff" stroke-width="1.7"/>` },
  ];
}

/** 拱窗晨光：拱形窗裡的漸層天空、太陽與水面 */
function dawn(a: AccentId): Layer[] {
  const arch = `M96 432V188a144 144 0 0 1 288 0V432Z`;
  const clip = `<clipPath id="c"><path d="${arch}"/></clipPath>`;
  const main = MAIN[a];
  const inside = (s: string) => `<defs>${clip}</defs><g clip-path="url(#c)">${s}</g>`;
  const warm: Ink = main === 3 ? 2 : 3;
  let ripples = "";
  const r = seeded(4);
  for (let i = 0; i < 9; i++) {
    const y = 348 + i * 9;
    const w = 118 - i * 9 + r() * 26;
    ripples += `<rect x="${f(240 - w / 2 + (r() - 0.5) * 14)}" y="${y}" width="${f(w)}" height="3" rx="1.5" fill="#fff"/>`;
  }
  return [
    { ink: 2, svg: inside(`<defs>${linear("y", 130, 432, [[0, 0], [0.7, 0.75], [1, 0.4]])}</defs><rect width="480" height="720" fill="url(#y)"/>`) },
    { ink: warm, svg: inside(`<defs>${linear("w", 150, 432, [[0, 0], [0.66, 0.42], [0.69, 0.3], [1, 0]])}</defs><rect width="480" height="720" fill="url(#w)"/>`) },
    { ink: main, svg: inside(`<defs>${linear("m", 44, 432, [[0, 1], [0.24, 0.8], [0.6, 0.1], [0.755, 0], [0.76, 0.5], [1, 1]])}</defs><rect width="480" height="720" fill="url(#m)"/>`) },
    { ink: 1, svg: inside(`<rect y="338" width="480" height="2" fill="#fff"/>`), line: true },
    {
      ink: 3,
      svg: inside(`<defs>${linear("s", 210, 338, [[0, 1], [0.55, 0.95], [1, 0.55]])}<clipPath id="h"><rect width="480" height="338"/></clipPath></defs><g clip-path="url(#h)"><circle cx="240" cy="296" r="66" fill="url(#s)"/></g>`),
    },
    { ink: 1, line: true, svg: inside(ripples) },
    {
      ink: 0,
      line: true,
      svg: `<g fill="none" stroke="#fff"><path d="${arch}" stroke-width="3"/><path d="M84 444V188a156 156 0 0 1 312 0V444Z" stroke-width="1.5"/></g>`,
    },
  ];
}

/** 直書信箋：雙框直欄，像老信紙 */
export const LETTER = { x: 36, y: 36, w: 408, h: 478, cols: [58, 58, 58, 66, 108, 60] }; // 由左到右
function letter(a: AccentId): Layer[] {
  const { x, y, w, h, cols } = LETTER;
  let rules = "";
  let cx = x;
  cols.slice(0, -1).forEach((c) => {
    cx += c;
    rules += `M${cx} ${y}V${y + h}`;
  });
  return [
    paper(480, 720, 0.12),
    {
      ink: a === "yellow" ? 0 : MAIN[a],
      line: true,
      svg: `<g fill="none" stroke="#fff"><rect x="${x - 8}" y="${y - 8}" width="${w + 16}" height="${h + 16}" stroke-width="5"/><path d="M${x} ${y}h${w}v${h}h-${w}Z${rules}" stroke-width="1.6"/></g>`,
    },
  ];
}

/** 等高線：整面主題色，細線在右邊密、往文字那側淡掉 */
function topo(a: AccentId): Layer[] {
  const W = 720;
  const H = 480;
  const s = 6;
  const n = noise2(12);
  const hill = (x: number, y: number, cx: number, cy: number, r: number) => Math.exp(-((x - cx) ** 2 + (y - cy) ** 2) / (r * r));
  const field = (x: number, y: number) =>
    1.1 * hill(x, y, 560, 130, 170) + 0.75 * hill(x, y, 330, 330, 150) + 0.5 * hill(x, y, 700, 420, 130) + 0.55 * n(x / 130, y / 130) + 0.16 * n(x / 52 + 9, y / 52);
  const thin: string[] = [];
  const thick: string[] = [];
  const g: number[][] = [];
  for (let j = 0; j <= H / s; j++) g.push(Array.from({ length: W / s + 1 }, (_, i) => field(i * s, j * s)));
  for (let lv = 0, z = 0.12; z < 1.9; z += 0.062, lv++) {
    const out = lv % 5 === 0 ? thick : thin;
    for (let j = 0; j < H / s; j++)
      for (let i = 0; i < W / s; i++) {
        const c = [g[j][i], g[j][i + 1], g[j + 1][i + 1], g[j + 1][i]];
        const pts: string[] = [];
        const e = [[0, 0, 1, 0], [1, 0, 1, 1], [1, 1, 0, 1], [0, 1, 0, 0]];
        for (let k = 0; k < 4; k++) {
          const p = c[k];
          const q = c[(k + 1) % 4];
          if (p > z === q > z) continue;
          const t = (z - p) / (q - p);
          pts.push(`${f((i + e[k][0] + (e[k][2] - e[k][0]) * t) * s)} ${f((j + e[k][1] + (e[k][3] - e[k][1]) * t) * s)}`);
        }
        for (let k = 0; k + 1 < pts.length; k += 2) out.push(`M${pts[k]}L${pts[k + 1]}`);
      }
  }
  // 左側文字區用底色把線蓋淡
  const veil = `<defs><linearGradient id="v">${stops([[0, 1], [0.4, 0.96], [0.62, 0.35], [0.8, 0]])}</linearGradient></defs><rect width="720" height="480" fill="url(#v)"/>`;
  const line: Ink = a === "yellow" ? 0 : 1;
  const path = (d: string[], w: number) => `<path d="${d.join("")}" fill="none" stroke="#fff" stroke-width="${w}" stroke-linecap="round"/>`;
  return [
    { ink: MAIN[a], svg: `<rect width="720" height="480" fill="#fff"/>` },
    { ink: line, line: true, svg: path(thin, 1.5) + path(thick, 3) },
    { ink: MAIN[a], svg: veil },
  ];
}

/** 花磚：台灣老屋的彩瓷磚，每片 120×120 */
function tile(a: AccentId): Layer[] {
  const t = 120;
  const c = t / 2;
  const petal = (len: number, w: number) => `M0 0C${w} ${-len * 0.3} ${w} ${-len * 0.72} 0 ${-len}C${-w} ${-len * 0.72} ${-w} ${-len * 0.3} 0 0Z`;
  const turn = (d: string, start: number, step: number, extra = "") => {
    let s = "";
    for (let k = start; k < 360; k += step) s += `<path d="${d}" transform="rotate(${k})" ${extra}/>`;
    return s;
  };
  const corners = (r: number) => [[-c, -c], [c, -c], [c, c], [-c, c]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join("");
  const all = (inner: string) => {
    let s = "";
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 2; i++)
        s += `<svg x="${i * t}" y="${j * t}" width="${t}" height="${t}" viewBox="${-c} ${-c} ${t} ${t}">${inner}</svg>`;
    return `<g fill="#fff" stroke="none">${s}</g>`;
  };
  const main = MAIN[a];
  const pair = PAIR[a];
  const petals: Ink = main === 2 ? 1 : 2;
  return [
    { ink: 2, svg: `<rect width="240" height="480" fill="${gray(0.16)}"/>` },
    { ink: main, line: true, svg: all(corners(43)) },
    { ink: 1, line: true, svg: all(corners(35)) },
    { ink: main, svg: all(corners(29)).replace('fill="#fff"', `fill="${gray(0.4)}"`) },
    { ink: main, line: true, svg: all(corners(13)) },
    { ink: 0, line: true, svg: all(turn(petal(57, 15), 0, 90)) },
    { ink: petals, line: true, svg: all(turn(petal(51, 10.5), 0, 90)) },
    { ink: main, line: true, svg: all(turn(petal(47, 19), 45, 90)) },
    { ink: 1, line: true, svg: all(turn(petal(35, 8), 45, 90)) },
    { ink: 0, line: true, svg: all(`<circle r="13"/>`) },
    { ink: pair, line: true, svg: all(`<circle r="9"/>`) },
    {
      ink: 0,
      line: true,
      svg: `<g stroke="#fff" stroke-width="2"><path d="M120 0V480M0 120H240M0 240H240M0 360H240"/></g><rect x="236" width="4" height="480" fill="#fff"/>`,
    },
  ];
}

/** 巨字的蓋層：白點由下往上變少，讓大字像印到一半墨淡掉 */
function type(): Layer[] {
  return [{ ink: 1, svg: `<defs>${linear("t", 150, 480, [[0, 0], [0.5, 0.35], [1, 0.93]])}</defs><rect width="400" height="480" fill="url(#t)"/>` }];
}

/** 裝飾藝術：黑底金線放射，QR 在中心 */
export const DECO = { cx: 548, cy: 240 };
function deco(a: AccentId): Layer[] {
  const { cx, cy } = DECO;
  let rays = "";
  let wedges = "";
  const R = 560;
  for (let i = 0; i < 72; i++) {
    const t = (i / 72) * Math.PI * 2;
    const p = (q: number, r: number) => `${f(cx + r * Math.cos(q))} ${f(cy + r * Math.sin(q))}`;
    rays += `M${p(t, 100)}L${p(t, R)}`;
    if (i % 6 === 0) wedges += `M${p(t, 100)}L${p(t, R)}L${p(t + Math.PI / 36, R)}L${p(t + Math.PI / 36, 100)}Z`;
  }
  const step = (r: number, k: number) => {
    const o = r + k;
    return `M${cx - r} ${cy - o}H${cx + r}V${cy - r}H${cx + o}V${cy + r}H${cx + r}V${cy + o}H${cx - r}V${cy + r}H${cx - o}V${cy - r}H${cx - r}Z`;
  };
  const clip = `<defs><clipPath id="c"><path d="M376 30H670V50H690V430H670V450H376Z"/></clipPath></defs>`;
  const fill: Ink = a === "black" ? 2 : MAIN[a];
  return [
    { ink: 0, svg: `<rect width="720" height="480" fill="#fff"/>` },
    { ink: fill, line: true, svg: `${clip}<path clip-path="url(#c)" d="${wedges}" fill="#fff"/>` },
    { ink: 2, line: true, svg: `${clip}<path clip-path="url(#c)" d="${rays}" stroke="#fff" stroke-width="1.6" fill="none"/>` },
    { ink: 0, line: true, svg: `<path d="${step(112, 20)}" fill="#fff"/>` },
    {
      ink: 2,
      line: true,
      svg: `<g fill="none" stroke="#fff"><path d="${step(112, 20)}" stroke-width="3"/><path d="${step(105, 17)}" stroke-width="1.5"/>
      <path d="M44 18H676V44H702V436H676V462H44V436H18V44H44Z" stroke-width="3"/><path d="M50 30H670V50H690V430H670V450H50V430H30V50H50Z" stroke-width="1.5"/><path d="M376 30V450" stroke-width="1.5"/></g>`,
    },
  ];
}

/** 票券：有缺口與撕線的票，底紋是防偽波紋 */
function ticket(a: AccentId): Layer[] {
  const main = MAIN[a];
  let waves = "";
  for (let k = 0; k < 22; k++) {
    let d = "";
    for (let x = 26; x <= 478; x += 4)
      d += `${d ? "L" : "M"}${x} ${f(134 + k * 3.6 + 22 * Math.sin(x / 37 + k * 0.16) * Math.sin(x / 118 + 0.4))}`;
    waves += `<path d="${d}"/>`;
  }
  let dash = "";
  for (let y = 52; y < 430; y += 14) dash += `<circle cx="486" cy="${y}" r="3" fill="#fff"/>`;
  return [
    { ink: main, svg: `<rect width="720" height="480" fill="#fff"/>` },
    {
      ink: 1,
      line: true,
      svg: `<path d="M38 24H466a20 20 0 0 0 40 0H682a14 14 0 0 1 14 14V442a14 14 0 0 1-14 14H506a20 20 0 0 0-40 0H38a14 14 0 0 1-14-14V38a14 14 0 0 1 14-14Z" fill="#fff"/>`,
    },
    { ink: main, svg: `<g fill="none" stroke="${gray(main === 2 ? 1 : 0.6)}" stroke-width="1.6">${waves}</g>` },
    { ink: main === 2 ? 0 : main, line: true, svg: dash },
  ];
}

/** 夜海：滿月、海平線的餘光與水面反光 */
function sea(a: AccentId): Layer[] {
  const main = MAIN[a];
  const r = seeded(33);
  let glints = "";
  for (let y = 326, i = 0; y < 480; y += 5 + i * 0.35, i++) {
    const spread = 26 + i * 3.4;
    const count = 2 + Math.floor(i / 5);
    for (let k = 0; k < count; k++) {
      const w = (10 + r() * 34) * (1 + i * 0.03);
      const x = 462 + (r() + r() - 1) * spread - w / 2;
      glints += `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(1.8 + i * 0.07)}" rx="1" fill="#fff"/>`;
    }
  }
  const n = noise2(5);
  let craters = "";
  for (let y = 60; y < 250; y += 4)
    for (let x = 400; x < 600; x += 4) {
      const v = n(x / 34, y / 34) * 0.7 + n(x / 13, y / 13) * 0.3;
      const edge = Math.hypot(x - 470, y - 134) / 80;
      const d = Math.max(0, (v - 0.5) * 1.5) + Math.max(0, edge - 0.72) * 0.9;
      if (d > 0.02) craters += `<rect x="${x}" y="${y}" width="4" height="4" fill="${gray(Math.min(0.6, d))}"/>`;
    }
  const disc = `<defs><clipPath id="m"><circle cx="484" cy="146" r="80"/></clipPath></defs>`;
  const glow: Ink = main === 0 ? 1 : main;
  return [
    { ink: 0, svg: `<rect width="720" height="480" fill="#fff"/>` },
    {
      ink: glow,
      svg: `<defs>${linear("g", 0, 480, main === 0 ? [[0, 0], [0.3, 0.02], [0.655, 0.5], [0.66, 0.22], [1, 0]] : [[0, 0.04], [0.3, 0.25], [0.655, 0.98], [0.66, main === 2 ? 0.24 : 0.5], [1, 0.08]])}</defs><rect width="720" height="480" fill="url(#g)"/>`,
    },
    { ink: 1, line: true, svg: `<circle cx="484" cy="146" r="80" fill="#fff"/>` },
    { ink: main === 2 ? 2 : 0, svg: `${disc}<g clip-path="url(#m)">${craters}</g>` },
    { ink: 1, line: true, svg: glints },
  ];
}

const ART: Record<StudioTemplateId, { w: number; h: number; draw: (a: AccentId) => Layer[] }> = {
  "p-ink": { w: 480, h: 720, draw: ink },
  "p-rosette": { w: 480, h: 720, draw: rosette },
  "p-riso": { w: 480, h: 720, draw: riso },
  "p-leaf": { w: 480, h: 720, draw: leaf },
  "p-dawn": { w: 480, h: 720, draw: dawn },
  "p-letter": { w: 480, h: 720, draw: letter },
  "l-topo": { w: 720, h: 480, draw: topo },
  "l-tile": { w: 720, h: 480, draw: tile },
  "l-type": { w: 720, h: 480, draw: type },
  "l-deco": { w: 720, h: 480, draw: deco },
  "l-ticket": { w: 720, h: 480, draw: ticket },
  "l-sea": { w: 720, h: 480, draw: sea },
};

// 插畫跟名片文字無關，畫過一次就留著（12 款 × 5 色，最多 60 張小 PNG）
const cache = new Map<string, Promise<string>>();
export function art(id: StudioTemplateId, accent: AccentId): Promise<string> {
  const key = `${id}:${accent}`;
  let hit = cache.get(key);
  if (!hit) {
    const { w, h, draw } = ART[id];
    hit = printLayers(w, h, draw(accent));
    hit.catch(() => cache.delete(key));
    cache.set(key, hit);
  }
  return hit;
}
