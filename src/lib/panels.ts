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
// 基本款：純色塊與黑體，畫在 render.tsx
export type ClassicTemplateId =
  | "p-minimal"
  | "p-block"
  | "p-center"
  | "p-geo"
  | "p-vertical"
  | "p-monogram"
  | "l-split"
  | "l-editorial"
  | "l-dark"
  | "l-band"
  | "l-blueprint"
  | "l-pattern";

// 質感款：油墨網點插畫＋宋體、楷體，畫在 studio.tsx
export type StudioTemplateId =
  | "p-ink"
  | "p-rosette"
  | "p-riso"
  | "p-leaf"
  | "p-dawn"
  | "p-letter"
  | "l-topo"
  | "l-tile"
  | "l-type"
  | "l-deco"
  | "l-ticket"
  | "l-sea";

export type TemplateId = ClassicTemplateId | StudioTemplateId;

export type Template = { id: TemplateId; label: string; landscape: boolean; studio?: true };

export const TEMPLATES: Template[] = [
  { id: "p-ink", label: "直式・遠山", landscape: false, studio: true },
  { id: "p-rosette", label: "直式・雕版花紋", landscape: false, studio: true },
  { id: "p-riso", label: "直式・疊色印刷", landscape: false, studio: true },
  { id: "p-leaf", label: "直式・枝葉", landscape: false, studio: true },
  { id: "p-dawn", label: "直式・拱窗晨光", landscape: false, studio: true },
  { id: "p-letter", label: "直式・直書信箋", landscape: false, studio: true },
  { id: "l-topo", label: "橫式・等高線", landscape: true, studio: true },
  { id: "l-tile", label: "橫式・花磚", landscape: true, studio: true },
  { id: "l-type", label: "橫式・巨字", landscape: true, studio: true },
  { id: "l-deco", label: "橫式・裝飾藝術", landscape: true, studio: true },
  { id: "l-ticket", label: "橫式・票券", landscape: true, studio: true },
  { id: "l-sea", label: "橫式・夜海", landscape: true, studio: true },
  { id: "p-minimal", label: "直式・極簡", landscape: false },
  { id: "p-block", label: "直式・大色塊", landscape: false },
  { id: "p-center", label: "直式・經典置中", landscape: false },
  { id: "p-geo", label: "直式・幾何", landscape: false },
  { id: "p-vertical", label: "直式・直書", landscape: false },
  { id: "p-monogram", label: "直式・字首徽章", landscape: false },
  { id: "l-split", label: "橫式・左右分欄", landscape: true },
  { id: "l-editorial", label: "橫式・雜誌大字", landscape: true },
  { id: "l-dark", label: "橫式・黑底", landscape: true },
  { id: "l-band", label: "橫式・色帶", landscape: true },
  { id: "l-blueprint", label: "橫式・藍圖", landscape: true },
  { id: "l-pattern", label: "橫式・圖紋", landscape: true },
];

export const DEFAULT_TEMPLATE: TemplateId = "p-minimal";

export const toTemplateId = (v: string | null | undefined): TemplateId =>
  TEMPLATES.find((t) => t.id === v)?.id ?? DEFAULT_TEMPLATE;

export const isLandscape = (id: TemplateId) => TEMPLATES.find((t) => t.id === id)?.landscape ?? false;

// 主題色：只用面板純色，大色塊和粗線條才不會變成棋盤格混色
// 值是實測色卡校正後的 RGB，轉檔時會對到單一色碼
export type AccentId = "blue" | "red" | "green" | "yellow" | "black";

export const ACCENTS: { id: AccentId; label: string; color: string }[] = [
  { id: "blue", label: "藍", color: "#3A6DDE" },
  { id: "red", label: "紅", color: "#BF2E23" },
  { id: "green", label: "綠", color: "#689289" },
  { id: "yellow", label: "黃", color: "#FFFF38" },
  { id: "black", label: "黑", color: "#000000" },
];

export const DEFAULT_ACCENT: AccentId = "blue";

export const toAccentId = (v: string | null | undefined): AccentId =>
  ACCENTS.find((a) => a.id === v)?.id ?? DEFAULT_ACCENT;

export const isStudio = (id: TemplateId): id is StudioTemplateId => TEMPLATES.find((t) => t.id === id)?.studio ?? false;
