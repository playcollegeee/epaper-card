import { cardFromParams } from "@/lib/card";
import { convert } from "@/lib/epd";
import { renderCard } from "@/lib/render";

// 名片預覽：GET /api/preview?org=&name=&title=&line=
//   預設回傳模擬面板顏色的 PNG；加 format=bin 下載 28,800 bytes 面板檔（可用 v0 韌體網頁上傳測試）
export const runtime = "nodejs";

export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const card = cardFromParams(params);
  try {
    const { frame, preview } = await convert(await renderCard(card));
    if (params.get("format") === "bin") {
      return new Response(new Uint8Array(frame), {
        headers: {
          "Content-Type": "application/octet-stream",
          "Content-Disposition": 'attachment; filename="card.bin"',
          "Cache-Control": "no-store",
        },
      });
    }
    return new Response(new Uint8Array(preview), {
      headers: { "Content-Type": "image/png", "Cache-Control": "no-store" },
    });
  } catch (e) {
    console.error("預覽失敗", e);
    return new Response("預覽失敗，請稍後再試", { status: 500 });
  }
}
