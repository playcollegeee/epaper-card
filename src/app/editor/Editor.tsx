"use client";

/**
 * 名片編輯器：在瀏覽器排版 240×240 → 轉成六色 → 上傳給裝置下載
 * 中文字由瀏覽器字型繪製，伺服器不用處理字型。
 */
import QRCode from "qrcode";
import { useCallback, useEffect, useRef, useState } from "react";
import { convert, EPD_H, EPD_W } from "@/lib/epd/palette";
import styles from "./editor.module.css";

type Fields = { name: string; title: string; line1: string; line2: string; qr: string };

const DEFAULT: Fields = {
  name: "王小明",
  title: "玩學院 機器人老師",
  line1: "LINE：playcollegeee",
  line2: "",
  qr: "https://playcollegeee.com",
};

const FONT = '"Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif';
const QR = 84; // QR code 邊長（像素）

/** 文字與 QR 畫在這層：不抖色，邊緣才會銳利 */
async function drawText(ctx: CanvasRenderingContext2D, f: Fields, hasPhoto: boolean) {
  ctx.clearRect(0, 0, EPD_W, EPD_H);
  ctx.fillStyle = "#000";
  ctx.textBaseline = "top";
  const left = hasPhoto ? 108 : 12;
  const fit = (text: string, size: number, weight: string, maxW: number) => {
    let s = size;
    do ctx.font = `${weight} ${s}px ${FONT}`;
    while (ctx.measureText(text).width > maxW && --s > 10);
  };
  fit(f.name, 30, "700", EPD_W - left - 8);
  ctx.fillText(f.name, left, 18);
  ctx.fillStyle = "#c00";
  fit(f.title, 16, "500", EPD_W - left - 8);
  ctx.fillText(f.title, left, 58);

  ctx.fillStyle = "#000";
  const textW = f.qr ? EPD_W - QR - 24 : EPD_W - 24;
  [f.line1, f.line2].filter(Boolean).forEach((t, k) => {
    fit(t, 14, "500", textW);
    ctx.fillText(t, 12, 150 + k * 22);
  });

  if (f.qr) {
    const qr = document.createElement("canvas");
    await QRCode.toCanvas(qr, f.qr, { margin: 1, width: QR, errorCorrectionLevel: "M" });
    ctx.drawImage(qr, EPD_W - QR - 8, EPD_H - QR - 8);
  }
}

export default function Editor() {
  const [f, setF] = useState<Fields>(DEFAULT);
  const [photo, setPhoto] = useState<HTMLImageElement | null>(null);
  const [deviceId, setDeviceId] = useState("");
  const [adminKey, setAdminKey] = useState("");
  const [msg, setMsg] = useState("");
  const previewRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef<Uint8Array | null>(null);

  useEffect(() => {
    // 只在瀏覽器讀取上次填的值（伺服器端沒有 localStorage，放在 effect 避免 hydration 不一致）
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDeviceId(localStorage.getItem("epd.deviceId") ?? "");
    setAdminKey(localStorage.getItem("epd.adminKey") ?? "");
  }, []);

  const render = useCallback(async () => {
    const base = document.createElement("canvas");
    base.width = EPD_W;
    base.height = EPD_H;
    const b = base.getContext("2d")!;
    b.fillStyle = "#fff";
    b.fillRect(0, 0, EPD_W, EPD_H);
    if (photo) {
      // 照片放左上 88×120，裁切填滿
      const bw = 88, bh = 120, s = Math.max(bw / photo.width, bh / photo.height);
      const sw = bw / s, sh = bh / s;
      b.drawImage(photo, (photo.width - sw) / 2, (photo.height - sh) / 2, sw, sh, 12, 12, bw, bh);
    }

    const top = document.createElement("canvas");
    top.width = EPD_W;
    top.height = EPD_H;
    const t = top.getContext("2d")!;
    await drawText(t, f, !!photo);

    const bp = b.getImageData(0, 0, EPD_W, EPD_H).data;
    const tp = t.getImageData(0, 0, EPD_W, EPD_H).data;
    const mask = new Uint8Array(EPD_W * EPD_H);
    for (let i = 0; i < EPD_W * EPD_H; i++) {
      if (tp[i * 4 + 3] >= 128) {
        bp.set([tp[i * 4], tp[i * 4 + 1], tp[i * 4 + 2], 255], i * 4); // 文字像素：實色、不抖
      } else {
        mask[i] = 1;
      }
    }
    const { frame, preview } = convert(bp, { ditherMask: mask });
    frameRef.current = frame;
    const p = previewRef.current!.getContext("2d")!;
    p.putImageData(new ImageData(new Uint8ClampedArray(preview), EPD_W, EPD_H), 0, 0);
  }, [f, photo]);

  useEffect(() => {
    render();
  }, [render]);

  const onPhoto = (file?: File) => {
    if (!file) return setPhoto(null);
    const img = new Image();
    img.onload = () => setPhoto(img);
    img.src = URL.createObjectURL(file);
  };

  const publish = async () => {
    if (!frameRef.current) return;
    localStorage.setItem("epd.deviceId", deviceId);
    localStorage.setItem("epd.adminKey", adminKey);
    setMsg("上傳中…");
    const res = await fetch(`/api/cards/${encodeURIComponent(deviceId)}`, {
      method: "PUT",
      headers: { Authorization: `Bearer ${adminKey}`, "Content-Type": "application/octet-stream" },
      body: new Blob([new Uint8Array(frameRef.current)]),
    });
    const j = await res.json().catch(() => ({}));
    setMsg(res.ok ? "已發布。按一下名片上的按鍵就會更新（約 30 秒）。" : `失敗：${j.error ?? res.status}`);
  };

  const download = () => {
    if (!frameRef.current) return;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([new Uint8Array(frameRef.current)]));
    a.download = `${deviceId || "card"}.bin`;
    a.click();
  };

  const field = (k: keyof Fields, label: string) => (
    <label className={styles.field}>
      <span>{label}</span>
      <input value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
    </label>
  );

  return (
    <div className={styles.wrap}>
      <section className={styles.form}>
        {field("name", "姓名")}
        {field("title", "職稱")}
        {field("line1", "聯絡資訊 1")}
        {field("line2", "聯絡資訊 2")}
        {field("qr", "QR code 網址（留空就不放）")}
        <label className={styles.field}>
          <span>照片或角色圖（選填）</span>
          <input type="file" accept="image/*" onChange={(e) => onPhoto(e.target.files?.[0])} />
        </label>
        <hr />
        <label className={styles.field}>
          <span>裝置 ID</span>
          <input value={deviceId} placeholder="例如 card-001" onChange={(e) => setDeviceId(e.target.value)} />
        </label>
        <label className={styles.field}>
          <span>管理金鑰</span>
          <input type="password" value={adminKey} onChange={(e) => setAdminKey(e.target.value)} />
        </label>
        <div className={styles.actions}>
          <button onClick={publish} disabled={!deviceId || !adminKey}>發布到名片</button>
          <button onClick={download} className={styles.secondary}>下載 .bin</button>
        </div>
        {msg && <p className={styles.msg}>{msg}</p>}
      </section>
      <section className={styles.previewBox}>
        <p>電子紙預覽（實測顏色）</p>
        <canvas ref={previewRef} width={EPD_W} height={EPD_H} className={styles.preview} />
      </section>
    </div>
  );
}
