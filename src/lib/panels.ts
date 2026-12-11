// 面板尺寸設定（瀏覽器與伺服器共用，不能引用 sharp 等伺服器套件）

export type PanelId = "154" | "370";

export type Panel = {
  id: PanelId;
  label: string;
  w: number; // 版面寬（直式名片）
  h: number;
  rotate180: boolean; // 面板裝反：伺服器先轉好，裝置照順序送就好（可以邊下載邊送）
  bytes: number;
};

export const PANELS: Record<PanelId, Panel> = {
  "154": { id: "154", label: "1.54 吋（240×240）", w: 240, h: 240, rotate180: false, bytes: (240 * 240) / 2 },
  "370": { id: "370", label: "3.7 吋（480×720）", w: 480, h: 720, rotate180: true, bytes: (480 * 720) / 2 },
};

export const DEFAULT_PANEL: PanelId = "370";

export const toPanelId = (v: string | null | undefined): PanelId => (v === "154" || v === "370" ? v : DEFAULT_PANEL);

/** 存檔大小對得上任一種面板才算正常 */
export const isFrameSize = (n: number) => Object.values(PANELS).some((p) => p.bytes === n);

// 名片版型（3.7 吋用；1.54 吋只有一種）
// 橫式版型先畫成 720×480，再轉 90 度塞進直式面板
export type TemplateId = "p-minimal" | "p-header" | "p-center" | "l-classic" | "l-stripe" | "l-bold";

export type Template = { id: TemplateId; label: string; landscape: boolean };

export const TEMPLATES: Template[] = [
  { id: "p-minimal", label: "直式・極簡", landscape: false },
  { id: "p-header", label: "直式・色塊標頭", landscape: false },
  { id: "p-center", label: "直式・置中經典", landscape: false },
  { id: "l-classic", label: "橫式・左右經典", landscape: true },
  { id: "l-stripe", label: "橫式・側邊色條", landscape: true },
  { id: "l-bold", label: "橫式・大字黑底", landscape: true },
];

export const DEFAULT_TEMPLATE: TemplateId = "p-minimal";

export const toTemplateId = (v: string | null | undefined): TemplateId =>
  TEMPLATES.find((t) => t.id === v)?.id ?? DEFAULT_TEMPLATE;

export const isLandscape = (id: TemplateId) => TEMPLATES.find((t) => t.id === id)?.landscape ?? false;
