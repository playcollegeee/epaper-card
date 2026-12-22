import { cardFromParams } from "@/lib/card";
import { toAccentId, toTemplateId } from "@/lib/epd";
import { makeCard } from "@/lib/make";

// 名片預覽：GET /api/preview?org=&name=&title=&line=&style=<版型>&accent=<主題色>
//   預設回傳模擬面板顏色的 PNG；加 format=bin 下載面板檔
export const runtime = "nodejs";

export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const card = cardFromParams(params);
  try {
    const { frame, preview } = await makeCard(card, toTemplateId(params.get("style")), toAccentId(params.get("accent")));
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
