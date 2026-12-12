"use client";

import { useState } from "react";

// 名片外框＋刷新動畫：真實面板會黑白閃幾下再上色（約 30 秒），這裡縮成約 2 秒示意
export default function RefreshCard({
  src,
  alt,
  ratio,
  tilt = false,
  replay = false,
}: {
  src: string;
  alt: string;
  ratio: string;
  tilt?: boolean;
  replay?: boolean;
}) {
  const [n, setN] = useState(0);
  return (
    <figure className="cardwrap">
      <div className={`device${tilt ? " tilt" : ""}`}>
        <div className="screen" style={{ aspectRatio: ratio }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt={alt} />
          <span key={n} className="flash" aria-hidden />
        </div>
      </div>
      {replay && (
        <figcaption className="hand-note">
          3.7 吋，跟一般名片差不多大
          <button type="button" className="linkbtn" onClick={() => setN(n + 1)}>
            再刷新一次
          </button>
        </figcaption>
      )}
    </figure>
  );
}
