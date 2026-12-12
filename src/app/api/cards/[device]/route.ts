import { checkBearer } from "@/lib/auth";
import { cardFromParams, type CardData } from "@/lib/card";
import { toAccentId, toPanelId, toTemplateId } from "@/lib/epd";
import { makeCard } from "@/lib/make";
import { frameEtag, isDeviceId, saveFrame, storeReady } from "@/lib/store";

// 發布名片：PUT /api/cards/<裝置序號>
//   Authorization: Bearer <EPD_ADMIN_KEY>（帳號系統完成前的暫時做法）
//   Body：{ name, title, org, phone, email, line, panel, style, accent }（panel："370" 3.7 吋、"154" 1.54 吋，預設 3.7 吋）
//   伺服器排版、轉成面板格式後存起來，裝置下次按鍵就會下載
export const runtime = "nodejs";

export async function PUT(req: Request, ctx: { params: Promise<{ device: string }> }) {
  const { device } = await ctx.params;
  if (!checkBearer(req, "EPD_ADMIN_KEY")) return Response.json({ error: "管理金鑰錯誤" }, { status: 401 });
  if (!isDeviceId(device)) return Response.json({ error: "裝置序號只能用英數、底線、連字號（3～40 字）" }, { status: 400 });
  if (!storeReady()) return Response.json({ error: "儲存空間尚未設定" }, { status: 503 });

  let body: Partial<CardData> & { panel?: string; style?: string; accent?: string };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "內容格式錯誤" }, { status: 400 });
  }
  // 沿用網址參數的檢查（長度、控制字元）
  const { panel: rawPanel, style, accent: rawAccent, ...fields } = body;
  const panel = toPanelId(rawPanel);
  const template = toTemplateId(style);
  const accent = toAccentId(rawAccent);
  const card = cardFromParams(new URLSearchParams(Object.entries(fields).map(([k, v]) => [k, String(v ?? "")])));
  const { frame } = await makeCard(card, panel, template, accent);
  await saveFrame(device, frame);
  return Response.json({ ok: true, panel, style: template, accent, bytes: frame.length, etag: frameEtag(frame) });
}
