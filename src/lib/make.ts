// 排版＋轉檔一次做完（預覽、發布、demo 共用）
import type { CardData } from "./card";
import { convert, isLandscape, isMagic, isSpecial, isStudio, type AccentId, type TemplateId } from "./epd";
import { renderCard } from "./render";
import { renderMagic } from "./magic";
import { renderSpecial } from "./special";
import { renderStudio } from "./studio";

export async function makeCard(card: CardData, template: TemplateId, accent: AccentId) {
  const png = isStudio(template)
    ? await renderStudio(card, template, accent)
    : isMagic(template)
      ? await renderMagic(card, template)
      : isSpecial(template)
        ? await renderSpecial(card, template)
        : await renderCard(card, template, accent);
  return convert(png, isLandscape(template));
}
