import { createHash } from "node:crypto";
import { DEMO_CARD } from "@/lib/card";
import { convert } from "@/lib/epd";
import { renderCard } from "@/lib/render";

// 裝置下載畫面：GET /api/epd/<裝置序號>
//   回傳 28,800 bytes 面板資料；ETag 讓裝置判斷內容有沒有變，沒變就不用刷新（省電）
//   目前只有示範裝置 demo；之後改成查資料庫（裝置序號＋裝置金鑰 Bearer 驗證，見 docs/規劃.md）
export const runtime = "nodejs";

export async function GET(req: Request, ctx: { params: Promise<{ device: string }> }) {
  const { device } = await ctx.params;
  if (device !== "demo") {
    return new Response("找不到這個裝置", { status: 404 });
  }
  const { frame } = await convert(await renderCard(DEMO_CARD));
  const etag = `"${createHash("sha256").update(frame).digest("hex").slice(0, 16)}"`;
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
