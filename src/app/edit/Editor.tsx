"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { DEMO_CARD, LIMITS, type CardData } from "@/lib/card";
import {
  ACCENTS,
  DEFAULT_ACCENT,
  DEFAULT_PANEL,
  DEFAULT_TEMPLATE,
  isLandscape,
  PANELS,
  TEMPLATES,
  type AccentId,
  type PanelId,
  type TemplateId,
} from "@/lib/panels";

const FIELDS: { key: keyof CardData; label: string; hint: string; type?: string }[] = [
  { key: "name", label: "姓名", hint: "名字長會自動縮小" },
  { key: "title", label: "職稱", hint: "例：品牌設計師、業務經理、店長" },
  { key: "org", label: "公司／品牌", hint: "選填" },
  { key: "phone", label: "電話", hint: "選填", type: "tel" },
  { key: "email", label: "Email", hint: "選填", type: "email" },
  { key: "line", label: "QR code 連結", hint: "LINE ID、LINE 加好友網址或任何網址；空白就不放" },
];

const TEMPLATE_GROUPS = [
  { title: "質感款", note: "油墨網點插畫、宋體與楷體", items: TEMPLATES.filter((t) => t.series === "studio") },
  { title: "特殊款", note: "掃 QR 為主，不印電話與 Email；固定配色", items: TEMPLATES.filter((t) => t.series === "special") },
  { title: "基本款", note: "純色塊、黑體", items: TEMPLATES.filter((t) => !t.series) },
];

export default function Editor() {
  const [card, setCard] = useState<CardData>(DEMO_CARD);
  const [panel, setPanel] = useState<PanelId>(DEFAULT_PANEL);
  const [style, setStyle] = useState<TemplateId>(DEFAULT_TEMPLATE);
  const [accent, setAccent] = useState<AccentId>(DEFAULT_ACCENT);
  // 縮圖用的內容（不含版型）；大預覽再加上版型
  const [base, setBase] = useState(() =>
    new URLSearchParams({ ...DEMO_CARD, panel: DEFAULT_PANEL, accent: DEFAULT_ACCENT }).toString(),
  );
  const query = `${base}&style=${style}`;
  const landscape = panel === "370" && isLandscape(style);
  const [w, h] = landscape ? [PANELS[panel].h, PANELS[panel].w] : [PANELS[panel].w, PANELS[panel].h];
  const [loading, setLoading] = useState(true);
  const imgRef = useRef<HTMLImageElement>(null);
  const [device, setDevice] = useState("");
  const [adminKey, setAdminKey] = useState("");
  const [msg, setMsg] = useState("");

  // 只在瀏覽器讀取上次填的裝置序號（伺服器端沒有 localStorage）
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDevice(localStorage.getItem("epd.device") ?? "");
  }, []);

  async function publish() {
    localStorage.setItem("epd.device", device);
    setMsg("發布中…");
    const res = await fetch(`/api/cards/${encodeURIComponent(device)}`, {
      method: "PUT",
      headers: { Authorization: `Bearer ${adminKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ ...card, panel, style, accent }),
    });
    const j = await res.json().catch(() => ({}));
    setMsg(res.ok ? "已發布。按一下名片上的按鍵就會更新（約 30 秒）。" : `發布失敗：${j.error ?? res.status}`);
  }

  // 停手 0.5 秒才重新產生預覽，避免每打一個字就請伺服器畫一次
  useEffect(() => {
    const t = setTimeout(() => setBase(new URLSearchParams({ ...card, panel, accent }).toString()), 500);
    return () => clearTimeout(t);
  }, [card, panel, accent]);
  // 換內容就顯示「產生中」；圖片若在程式接手前就載完（第一次開頁），直接當作已完成
  useEffect(() => setLoading(!imgRef.current?.complete), [query]);

  const src = useMemo(() => `/api/preview?${query}`, [query]);

  return (
    <div className="editor">
      <form onSubmit={(e) => e.preventDefault()}>
        <fieldset className="group">
          <legend>名片尺寸</legend>
          <div className="chips">
            {(Object.keys(PANELS) as PanelId[]).map((id) => (
              <label key={id} className="chip">
                <input type="radio" name="panel" checked={panel === id} onChange={() => setPanel(id)} />
                <span>{PANELS[id].label}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="group">
          <legend>主題色</legend>
          <div className="chips">
            {ACCENTS.map((a) => (
              <label key={a.id} className="chip">
                <input type="radio" name="accent" checked={accent === a.id} onChange={() => setAccent(a.id)} />
                <span>
                  <i className="swatch" style={{ background: a.color }} aria-hidden />
                  {a.label}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        {panel === "370" && (
          <fieldset className="group">
            <legend>版型</legend>
            {TEMPLATE_GROUPS.map((g) => (
              <div key={g.title} className="tplgroup">
                <h3>
                  {g.title}<small>{g.note}</small>
                </h3>
                <div className="templates">
                  {g.items.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      className={`tpl${style === t.id ? " on" : ""}`}
                      aria-pressed={style === t.id}
                      onClick={() => setStyle(t.id)}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={`/api/preview?${base}&style=${t.id}`} alt="" loading="lazy" />
                      <span>{t.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </fieldset>
        )}
        <fieldset className="group">
          <legend>名片內容</legend>
          <div className="fields">
            {FIELDS.map((f) => (
              <label key={f.key} className={`field${f.key === "line" ? " wide" : ""}`}>
                {f.label}
                <input
                  type={f.type ?? "text"}
                  value={card[f.key]}
                  maxLength={LIMITS[f.key]}
                  onChange={(e) => setCard({ ...card, [f.key]: e.target.value })}
                />
                <small>{f.hint}</small>
              </label>
            ))}
          </div>
        </fieldset>
        <details className="devtools">
          <summary>發布到名片（測試版）</summary>
          <div className="fields">
            <label className="field">
              裝置序號
              <input value={device} placeholder="例：card-001" onChange={(e) => setDevice(e.target.value)} />
            </label>
            <label className="field">
              管理金鑰
              <input type="password" value={adminKey} onChange={(e) => setAdminKey(e.target.value)} />
              <small>帳號系統完成前的暫時做法</small>
            </label>
          </div>
          <div className="cta">
            <button type="button" className="btn" disabled={!device || !adminKey} onClick={publish}>
              發布到名片
            </button>
            <a className="btn ghost" href={`/api/preview?${query}&format=bin`}>
              下載面板檔（.bin）
            </a>
          </div>
          {msg && (
            <p className="msg" role="status">
              {msg}
            </p>
          )}
        </details>
      </form>
      <div className="preview">
        <div className="device">
          <div className="screen" style={{ aspectRatio: `${w} / ${h}` }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img ref={imgRef} src={src} alt="名片預覽" onLoad={() => setLoading(false)} />
          </div>
        </div>
        <p className="hand-note" aria-live="polite">
          {loading ? "產生預覽中…" : `${w} × ${h}，六色電子紙`}
        </p>
        {panel === "370" && <p className="tiny">3.7 吋顏色暫用 1.54 吋色卡模擬，實測後再校正。</p>}
      </div>
    </div>
  );
}
