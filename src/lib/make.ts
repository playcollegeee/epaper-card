// 排版＋轉檔一次做完（預覽、發布、demo 共用）
import type { CardData } from "./card";
import { convert, isLandscape, isStudio, type AccentId, type PanelId, type TemplateId } from "./epd";
import { renderCard } from "./render";
import { renderStudio } from "./studio";

export async function makeCard(card: CardData, panel: PanelId, template: TemplateId, accent: AccentId) {
  const landscape = panel === "370" && isLandscape(template);
  // 1.54 吋只有一種版型，由 renderCard 處理
  const png = isStudio(template)
    ? panel === "370"
      ? await renderStudio(card, template, accent)
      : await renderCard(card, panel, undefined, accent)
    : await renderCard(card, panel, template, accent);
  return convert(png, panel, landscape);
}
