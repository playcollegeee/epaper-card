/**
 * 名片編輯頁上傳畫面
 *
 * PUT /api/cards/<deviceId>
 *   Authorization: Bearer <EPD_ADMIN_KEY>
 *   Body：28,800 bytes 面板資料（由編輯頁在瀏覽器排版、轉色後送出）
 */
import { checkBearer } from "@/lib/auth";
import { FRAME_BYTES } from "@/lib/epd/palette";
import { frameEtag, isDeviceId, saveFrame, storeReady } from "@/lib/store";

export async function PUT(req: Request, ctx: RouteContext<"/api/cards/[deviceId]">) {
  const { deviceId } = await ctx.params;
  if (!checkBearer(req, "EPD_ADMIN_KEY")) return Response.json({ error: "管理金鑰錯誤" }, { status: 401 });
  if (!isDeviceId(deviceId)) return Response.json({ error: "裝置 ID 只能用英數、底線、連字號（3～40 字）" }, { status: 400 });
  if (!storeReady()) return Response.json({ error: "儲存空間尚未設定" }, { status: 503 });

  const frame = new Uint8Array(await req.arrayBuffer());
  if (frame.length !== FRAME_BYTES) return Response.json({ error: `畫面大小應為 ${FRAME_BYTES} bytes` }, { status: 400 });

  await saveFrame(deviceId, frame);
  return Response.json({ ok: true, etag: frameEtag(frame) });
}
