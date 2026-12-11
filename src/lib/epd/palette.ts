/**
 * 1.54 吋 E6 六色電子紙（240×240，IST7513）轉圖
 *
 * 移植自 epd154_palette.py：
 * - 18 色實測調色盤（6 原色＋12 種 50% 棋盤混色），以白色格做白平衡
 * - 線性光空間 Floyd–Steinberg 誤差擴散
 * - 每像素 4 bits，兩像素一個 byte（高 4 bits 在左），共 28,800 bytes
 * - 方向：排針在右側時第 0 列在最上面，不需翻轉
 *
 * 純 TypeScript，瀏覽器（編輯器預覽）和伺服器都能用。
 */

export const EPD_W = 240;
export const EPD_H = 240;
export const FRAME_BYTES = (EPD_W * EPD_H) / 2;

/** 面板色碼：0 黑、1 白、2 黃、3 紅、5 藍、6 綠 */
type Pair = readonly [number, number];

// 實拍色卡量測值（白平衡前），2026-11-24
const MEASURED: ReadonlyArray<readonly [Pair, readonly [number, number, number]]> = [
  [[0, 0], [10, 12, 29]], // 黑
  [[1, 1], [140, 140, 140]], // 白
  [[2, 2], [164, 147, 31]], // 黃
  [[3, 3], [105, 25, 19]], // 紅
  [[5, 5], [32, 60, 122]], // 藍
  [[6, 6], [57, 80, 75]], // 綠
  [[0, 1], [72, 77, 93]], // 灰
  [[3, 2], [144, 109, 43]], // 橘
  [[5, 6], [53, 75, 98]], // 青
  [[3, 1], [119, 88, 86]], // 粉紅
  [[5, 1], [84, 99, 140]], // 淺藍
  [[2, 6], [140, 135, 53]], // 黃綠
  [[3, 5], [67, 50, 73]], // 紫
  [[0, 3], [64, 22, 26]], // 酒紅
  [[6, 1], [116, 120, 106]], // 淺綠
  [[2, 1], [162, 151, 96]], // 淺黃
  [[0, 5], [38, 45, 81]], // 深藍
  [[2, 5], [118, 121, 102]], // 灰綠
];

const WHITE = 140;

export interface PaletteEntry {
  pair: Pair;
  /** 白平衡後的 sRGB（0..255），用來預覽面板實際顏色 */
  rgb: [number, number, number];
}

export function buildPalette(sixOnly = false): PaletteEntry[] {
  return MEASURED.filter(([p]) => !sixOnly || p[0] === p[1]).map(([pair, v]) => ({
    pair,
    rgb: v.map((c) => Math.min(255, Math.max(0, (c * 255) / WHITE))) as [number, number, number],
  }));
}

const toLin = (c: number) => {
  const x = Math.min(1, Math.max(0, c / 255));
  return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
};
const toSrgb01 = (c: number) => {
  const x = Math.min(1, Math.max(0, c));
  return x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055;
};

export interface ConvertResult {
  /** 28,800 bytes，直接送面板 */
  frame: Uint8Array;
  /** 240×240×4 RGBA，用實測顏色模擬面板效果 */
  preview: Uint8ClampedArray;
}

/**
 * 240×240 RGBA 像素 → 面板資料
 * @param rgba 長度 240*240*4，透明部分當白色
 * @param dither false 時直接取最近色（適合文字、QR code 等色塊）
 */
export function convert(
  rgba: Uint8ClampedArray | Uint8Array,
  opts: {
    dither?: boolean;
    sixOnly?: boolean;
    /** 長度 240*240；0 的像素不抖色、直接取最近色（文字、QR code 用，邊緣才會銳利） */
    ditherMask?: Uint8Array;
  } = {},
): ConvertResult {
  if (rgba.length !== EPD_W * EPD_H * 4) throw new Error(`需要 ${EPD_W}x${EPD_H} RGBA`);
  const dither = opts.dither ?? true;
  const pal = buildPalette(opts.sixOnly);
  const n = pal.length;
  const palLin = pal.map((p) => p.rgb.map(toLin));
  const palGamma = pal.map((p) => p.rgb.map((c) => c / 255));
  const wt = [0.9, 1.77, 0.33]; // (0.30, 0.59, 0.11) * 3

  // 工作緩衝：線性光
  const work = new Float32Array(EPD_W * EPD_H * 3);
  for (let i = 0; i < EPD_W * EPD_H; i++) {
    const a = rgba[i * 4 + 3] / 255;
    for (let c = 0; c < 3; c++) work[i * 3 + c] = toLin(rgba[i * 4 + c] * a + 255 * (1 - a));
  }

  const codes = new Uint8Array(EPD_W * EPD_H);
  const preview = new Uint8ClampedArray(EPD_W * EPD_H * 4);
  const spread = (x: number, y: number, e: number[], f: number) => {
    if (x < 0 || x >= EPD_W || y >= EPD_H) return;
    const j = (y * EPD_W + x) * 3;
    work[j] += e[0] * f;
    work[j + 1] += e[1] * f;
    work[j + 2] += e[2] * f;
  };

  for (let y = 0; y < EPD_H; y++) {
    for (let x = 0; x < EPD_W; x++) {
      const i = y * EPD_W + x;
      const diffuse = dither && (!opts.ditherMask || opts.ditherMask[i] !== 0);
      // 不抖色的像素用原始顏色，不吃旁邊擴散過來的誤差
      const px = diffuse
        ? [0, 1, 2].map((c) => Math.min(1, Math.max(0, work[i * 3 + c])))
        : [0, 1, 2].map((c) => toLin(rgba[i * 4 + c] * (rgba[i * 4 + 3] / 255) + 255 * (1 - rgba[i * 4 + 3] / 255)));
      const pg = px.map(toSrgb01);
      let best = 0;
      let bestD = Infinity;
      for (let k = 0; k < n; k++) {
        const g = palGamma[k];
        const d = wt[0] * (g[0] - pg[0]) ** 2 + wt[1] * (g[1] - pg[1]) ** 2 + wt[2] * (g[2] - pg[2]) ** 2;
        if (d < bestD) {
          bestD = d;
          best = k;
        }
      }
      codes[i] = pal[best].pair[(x + y) & 1];
      preview.set([...pal[best].rgb, 255], i * 4);
      if (diffuse) {
        const e = [0, 1, 2].map((c) => px[c] - palLin[best][c]);
        spread(x + 1, y, e, 7 / 16);
        spread(x - 1, y + 1, e, 3 / 16);
        spread(x, y + 1, e, 5 / 16);
        spread(x + 1, y + 1, e, 1 / 16);
      }
    }
  }
  return { frame: pack(codes), preview };
}

/** 每列兩像素一個 byte，左邊像素在高 4 bits */
export function pack(codes: Uint8Array): Uint8Array {
  const out = new Uint8Array(FRAME_BYTES);
  for (let i = 0; i < FRAME_BYTES; i++) out[i] = ((codes[i * 2] & 0xf) << 4) | (codes[i * 2 + 1] & 0xf);
  return out;
}
