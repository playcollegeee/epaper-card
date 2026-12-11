/**
 * 裝置下載畫面
 *
 * GET /api/epd/<deviceId>
 *   Authorization: Bearer <EPD_DEVICE_KEY>
 *   If-None-Match: <上次的 ETag>   （畫面沒變就回 304，裝置可以不刷新、直接睡覺，省電）
 *
 * 回應：200 application/octet-stream，28,800 bytes（1.54 吋 240×240 六色）
 */
import { checkBearer } from "@/lib/auth";
import { FRAME_BYTES } from "@/lib/epd/palette";
import { frameEtag, isDeviceId, loadFrame, storeReady } from "@/lib/store";

export async function GET(req: Request, ctx: RouteContext<"/api/epd/[deviceId]">) {
  const { deviceId } = await ctx.params;
  if (!checkBearer(req, "EPD_DEVICE_KEY")) return new Response("unauthorized", { status: 401 });
  if (!isDeviceId(deviceId)) return new Response("bad device id", { status: 400 });
  if (!storeReady()) return new Response("storage not configured", { status: 503 });

  const frame = await loadFrame(deviceId);
  if (!frame) return new Response("no frame", { status: 404 });
  if (frame.length !== FRAME_BYTES) return new Response("corrupt frame", { status: 500 });

  const etag = frameEtag(frame);
  const headers = { ETag: etag, "Cache-Control": "no-store" };
  if (req.headers.get("if-none-match") === etag) return new Response(null, { status: 304, headers });

  return new Response(Buffer.from(frame), {
    headers: { ...headers, "Content-Type": "application/octet-stream", "Content-Length": String(FRAME_BYTES) },
  });
}
