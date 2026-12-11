import { checkBearer } from "@/lib/auth";
import { DEMO_CARD } from "@/lib/card";
import { isFrameSize, toAccentId, toPanelId, toTemplateId } from "@/lib/epd";
import { makeCard } from "@/lib/make";
import { frameEtag, isDeviceId, loadFrame, storeReady } from "@/lib/store";

// 裝置下載畫面：GET /api/epd/<裝置序號>
//   Authorization: Bearer <EPD_DEVICE_KEY>（demo 不用）
//   If-None-Match: <上次的 ETag> → 內容沒變回 304，裝置不用刷新（省電）
//   回傳面板資料（1.54 吋 28,800 bytes；3.7 吋 172,800 bytes，已轉好 180 度，照順序送面板即可）
//   demo 可加 ?panel=154 或 ?panel=370（預設 3.7 吋）
export const runtime = "nodejs";

export async function GET(req: Request, ctx: { params: Promise<{ device: string }> }) {
  const { device } = await ctx.params;

  let frame: Uint8Array | null;
  if (device === "demo") {
    const q = new URL(req.url).searchParams;
    frame = (await makeCard(DEMO_CARD, toPanelId(q.get("panel")), toTemplateId(q.get("style")), toAccentId(q.get("accent")))).frame;
  } else {
    if (!checkBearer(req, "EPD_DEVICE_KEY")) return new Response("unauthorized", { status: 401 });
    if (!isDeviceId(device)) return new Response("bad device id", { status: 400 });
    if (!storeReady()) return new Response("storage not configured", { status: 503 });
    frame = await loadFrame(device);
    if (!frame) return new Response("找不到這個裝置的名片，請先在網站發布", { status: 404 });
    if (!isFrameSize(frame.length)) return new Response("corrupt frame", { status: 500 });
  }

  const etag = frameEtag(frame);
  if (req.headers.get("if-none-match") === etag) {
    return new Response(null, { status: 304, headers: { ETag: etag } });
  }
  return new Response(new Uint8Array(frame), {
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Length": String(frame.length),
      ETag: etag,
      "Cache-Control": "no-store",
    },
  });
}
