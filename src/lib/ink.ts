// 油墨網點：像孔版印刷一樣，一層一層把「單一顏色的墨」疊上去
//   每層是一張灰階 SVG（白＝墨最濃、黑＝沒有墨），濃淡用藍噪點轉成大小一致、不規則的細點
//   輸出的每個像素都是面板純色，後面 epd.ts 轉檔時不會再改變顏色

import sharp from "sharp";
import { inkRgb } from "./epd";

/** 面板色碼：0 黑 1 白 2 黃 3 紅 5 藍 6 綠 */
export type Ink = 0 | 1 | 2 | 3 | 5 | 6;

export type Layer = {
  ink: Ink;
  svg: string; // <svg> 裡面的內容，畫布已填黑
  line?: boolean; // 線條稿：直接切成有或沒有，不打網點（細線才不會斷）
};

const N = 64;

/** 64×64 藍噪點門檻表：每次把下一點放在離其他點最遠的空位，點才會均勻又看不出規律 */
function blueNoise(): Uint8Array {
  const size = N * N;
  const kernel = new Float32Array(size);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const dx = Math.min(x, N - x);
      const dy = Math.min(y, N - y);
      kernel[y * N + x] = Math.exp(-(dx * dx + dy * dy) / (2 * 1.9 * 1.9));
    }
  const energy = new Float32Array(size);
  const rand = seeded(7);
  for (let i = 0; i < size; i++) energy[i] = rand() * 0.02; // 一點亂數，避免排成格子
  const out = new Uint8Array(size);
  for (let rank = 0; rank < size; rank++) {
    let best = 0;
    for (let i = 1; i < size; i++) if (energy[i] < energy[best]) best = i;
    out[best] = Math.floor((rank * 255) / size); // 0..254：濃度 255 一定全滿
    const bx = best % N;
    const by = (best - bx) / N;
    for (let y = 0; y < N; y++) {
      const ky = ((y - by + N) % N) * N;
      for (let x = 0; x < N; x++) energy[y * N + x] += kernel[ky + ((x - bx + N) % N)];
    }
    energy[best] = Infinity;
  }
  return out;
}

let noise: Uint8Array | undefined;

/** 固定種子的亂數：同一款版型每次畫出來都一樣，裝置才不會誤以為內容有變 */
export function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 把各層依序疊印成 PNG（data URI）；沒有墨的地方是透明，露出底下的紙色 */
export async function printLayers(w: number, h: number, layers: Layer[]): Promise<string> {
  noise ??= blueNoise();
  const mask = noise;
  const out = Buffer.alloc(w * h * 4);
  const plates = await Promise.all(
    layers.map((l) =>
      sharp(
        Buffer.from(
          `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="#000"/>${l.svg}</svg>`,
        ),
      )
        .removeAlpha()
        .extractChannel(0)
        .raw()
        .toBuffer(),
    ),
  );
  plates.forEach((plate, n) => {
    const { ink, line } = layers[n];
    const [r, g, b] = inkRgb(ink);
    // 每層錯開網點位置，兩色重疊時才會並排混色，而不是互相蓋掉
    const ox = (n * 23) % N;
    const oy = (n * 41) % N;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        const limit = line ? 127 : mask[((y + oy) % N) * N + ((x + ox) % N)];
        if (plate[i] <= limit) continue;
        out[i * 4] = r;
        out[i * 4 + 1] = g;
        out[i * 4 + 2] = b;
        out[i * 4 + 3] = 255;
      }
  });
  const png = await sharp(out, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer();
  return `data:image/png;base64,${png.toString("base64")}`;
}
