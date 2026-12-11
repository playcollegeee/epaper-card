"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { DEMO_CARD, LIMITS, type CardData } from "@/lib/card";

const FIELDS: { key: keyof CardData; label: string; hint: string }[] = [
  { key: "org", label: "單位", hint: "例：公司或學校名稱" },
  { key: "name", label: "姓名", hint: "最多 8 個字" },
  { key: "title", label: "職稱", hint: "例：課程老師、業務經理" },
  { key: "line", label: "LINE ID", hint: "會產生加好友的 QR code；空白就不放" },
];

export default function Editor() {
  const [card, setCard] = useState<CardData>(DEMO_CARD);
  const [query, setQuery] = useState(() => new URLSearchParams(DEMO_CARD).toString());
  const [loading, setLoading] = useState(true);
  const imgRef = useRef<HTMLImageElement>(null);

  // 停手 0.5 秒才重新產生預覽，避免每打一個字就請伺服器畫一次
  useEffect(() => {
    const t = setTimeout(() => setQuery(new URLSearchParams(card).toString()), 500);
    return () => clearTimeout(t);
  }, [card]);
  // 換內容就顯示「產生中」；圖片若在程式接手前就載完（第一次開頁），直接當作已完成
  useEffect(() => setLoading(!imgRef.current?.complete), [query]);

  const src = useMemo(() => `/api/preview?${query}`, [query]);

  return (
    <div className="editor">
      <form onSubmit={(e) => e.preventDefault()}>
        {FIELDS.map((f) => (
          <label key={f.key} className="field">
            {f.label}
            <input
              value={card[f.key]}
              maxLength={LIMITS[f.key]}
              onChange={(e) => setCard({ ...card, [f.key]: e.target.value })}
            />
            <small>{f.hint}</small>
          </label>
        ))}
        <a className="btn ghost" href={`/api/preview?${query}&format=bin`}>
          下載面板檔（.bin，開發測試用）
        </a>
      </form>
      <div className="preview">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img ref={imgRef} src={src} alt="名片預覽" onLoad={() => setLoading(false)} />
        <p className="note">{loading ? "產生預覽中…" : "240 × 240，六色電子紙"}</p>
      </div>
    </div>
  );
}
