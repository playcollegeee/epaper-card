// 六色電子紙轉檔：選色、打包成面板格式（每像素 4 bit）
// 調色盤與演算法移植自 D:\dev\epaper\epd154_colortest\epd154_palette.py（1.54 吋實機色卡實測值）
// 3.7 吋還沒拍色卡，暫時沿用 1.54 吋的調色盤（推測兩片面板顏色相近，實測後再分開）

import sharp from "sharp";

import { PANELS, DEFAULT_PANEL, type PanelId } from "./panels";
export * from "./panels";

// 色碼：0 黑 1 白 2 黃 3 紅 5 藍 6 綠；兩碼不同＝2×2 棋盤格混色
// 數值是照片量測值（白平衡前），下方以白色為基準校正到 0..255
const MEASURED: [number, number, [number, number, number]][] = [
  [0, 0, [10, 12, 29]], // 黑
  [1, 1, [140, 140, 140]], // 白
  [2, 2, [164, 147, 31]], // 黃
  [3, 3, [105, 25, 19]], // 紅
  [5, 5, [32, 60, 122]], // 藍
  [6, 6, [57, 80, 75]], // 綠
  [0, 1, [72, 77, 93]], // 灰
  [3, 2, [144, 109, 43]], // 橘（也是品牌暖黃的替代色）
  [5, 6, [53, 75, 98]], // 青
  [3, 1, [119, 88, 86]], // 粉紅
  [5, 1, [84, 99, 140]], // 淺藍
  [2, 6, [140, 135, 53]], // 黃綠
  [3, 5, [67, 50, 73]], // 紫
  [0, 3, [64, 22, 26]], // 酒紅
  [6, 1, [116, 120, 106]], // 淺綠
  [2, 1, [162, 151, 96]], // 淺黃
  [0, 5, [38, 45, 81]], // 深藍
  [2, 5, [118, 121, 102]], // 灰綠
];

const PALETTE = MEASURED.map(([a, b, rgb]) => ({
  pair: [a, b] as const,
  rgb: rgb.map((v) => Math.min(255, (v * 255) / 140)) as [number, number, number],
}));

/** 純色色碼對應的 RGB（四捨五入），給油墨網點用 */
export function inkRgb(code: number): [number, number, number] {
  const hit = PALETTE.find((p) => p.pair[0] === code && p.pair[1] === code) ?? PALETTE[0];
  return hit.rgb.map(Math.round) as [number, number, number];
}

// 加權距離（gamma 空間），權重同 Python 版
const WEIGHT = [0.9, 1.77, 0.33];

function nearestIndex(r: number, g: number, b: number): number {
  let best = 0;
  let bestD = Infinity;
  for (let i = 0; i < PALETTE.length; i++) {
    const p = PALETTE[i].rgb;
    const d =
      WEIGHT[0] * (p[0] - r) ** 2 + WEIGHT[1] * (p[1] - g) ** 2 + WEIGHT[2] * (p[2] - b) ** 2;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

export type Converted = {
  frame: Buffer; // 給裝置（1.54 吋 28,800 bytes；3.7 吋 172,800 bytes）
  preview: Buffer; // 模擬面板顏色的 PNG（放大 2 倍）
};

/**
 * 把任意圖片轉成指定面板的格式。名片以文字和色塊為主，用「最接近色」不抖動，字比較乾淨。
 * 每像素 4 bit，行優先，高半字節 = 偶數 x。
 */
export async function convert(
  input: Buffer,
  panelId: PanelId = DEFAULT_PANEL,
  landscape = false,
): Promise<Converted> {
  const { w: W, h: H, rotate180, bytes } = PANELS[panelId];
  // 橫式版型：版面是 720×480，順時針轉 90 度塞進直式面板（拿名片時往左轉就是正的；方向待實機確認）
  const { data } = await sharp(input)
    .flatten({ background: "#ffffff" })
    .rotate(landscape ? 90 : 0)
    .resize(W, H, { fit: "cover" })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const frame = Buffer.alloc(bytes);
  const shown = Buffer.alloc(W * H * 3);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const o = (y * W + x) * 3;
      const i = nearestIndex(data[o], data[o + 1], data[o + 2]);
      const code = PALETTE[i].pair[(x + y) & 1];
      // 轉 180 度：(x, y) 寫到面板的 (W-1-x, H-1-y)
      const px = rotate180 ? W - 1 - x : x;
      const py = rotate180 ? H - 1 - y : y;
      const byte = py * (W / 2) + (px >> 1);
      frame[byte] |= (px & 1) === 0 ? code << 4 : code;
      const c = PALETTE[i].rgb;
      shown[o] = c[0];
      shown[o + 1] = c[1];
      shown[o + 2] = c[2];
    }
  }

  // 預覽圖是正著看的樣子（不轉）；小面板放大 2 倍
  const scale = W < 400 ? 2 : 1;
  let preview = await sharp(shown, { raw: { width: W, height: H, channels: 3 } })
    .resize(W * scale, H * scale, { kernel: "nearest" })
    .png()
    .toBuffer();
  // 預覽轉回橫的給人看（sharp 一條流程裡旋轉會先於縮放，所以分兩步）
  if (landscape) preview = await sharp(preview).rotate(270).png().toBuffer();
  return { frame, preview };
}
