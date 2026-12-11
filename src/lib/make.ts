// 排版＋轉檔一次做完（預覽、發布、demo 共用）
import type { CardData } from "./card";
import { convert, isLandscape, type AccentId, type PanelId, type TemplateId } from "./epd";
import { renderCard } from "./render";

export async function makeCard(card: CardData, panel: PanelId, template: TemplateId, accent: AccentId) {
  const landscape = panel === "370" && isLandscape(template);
  return convert(await renderCard(card, panel, template, accent), panel, landscape);
}
