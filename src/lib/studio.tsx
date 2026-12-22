// 質感款版型（3.7 吋，直式 480×720、橫式 720×480）
//   底圖是 art.ts 的油墨網點插畫，這裡只排文字與 QR
//   字型：思源宋體、霞鶩文楷、思源黑體特粗，英數另外配字；全部向 Google Fonts 取用到的字

import { ImageResponse } from "next/og";
import type { CSSProperties, ReactElement, ReactNode } from "react";
import { art, DECO, LETTER } from "./art";
import { lineLabel, lineUrl, qrKind, type CardData } from "./card";
import { ACCENTS, isLandscape, type AccentId, type StudioTemplateId } from "./panels";
import { loadFont, qrSvg } from "./render";

type Style = Record<string, string | number>;

const K = "#000000";
const W = "#ffffff";

const SERIF = "Garamond, Song, Hei";
const KAI = "Garamond, Kai, Hei";
const SANS = "Jost, Hei";
const HEAVY = "JostBold, HeiBlack, Hei";
const MONO = "Barlow, Hei";

const FONTS: { name: string; family: string; weight: 400 | 500 | 600 | 700 | 900; latin?: true }[] = [
  { name: "Garamond", family: "EB Garamond", weight: 500, latin: true },
  { name: "Jost", family: "Jost", weight: 500, latin: true },
  { name: "JostBold", family: "Jost", weight: 700, latin: true },
  { name: "Barlow", family: "Barlow", weight: 500, latin: true },
  { name: "Song", family: "Noto Serif TC", weight: 600 },
  { name: "Kai", family: "LXGW WenKai TC", weight: 700 },
  { name: "HeiBlack", family: "Noto Sans TC", weight: 900 },
  { name: "Hei", family: "Noto Sans TC", weight: 500 },
];

const isAscii = (s: string) => /^[\x00-\x7f]*$/.test(s);

/** 估字寬（以字級為 1）：中文 1、大寫 0.72、其他英數 0.54 */
function units(text: string, spacing: number): number {
  let n = 0;
  for (const ch of text) n += (/[A-Z@MW]/.test(ch) ? 0.72 : /[\x00-\x7f]/.test(ch) ? 0.54 : 1) + spacing;
  return n;
}

const MIN = 15; // 小於這個字級在 3.7 吋上不好讀（約 1.6 mm），改成拆兩行

/** 太長的文字拆兩行：優先斷在靠中間的空白、@、/、. 前後，沒有就從中間斷 */
function halves(text: string): [string, string] {
  const chars = [...text];
  const mid = chars.length / 2;
  let cut = Math.ceil(mid);
  let best = chars.length * 0.3; // 離中間太遠的斷點不用
  chars.forEach((ch, i) => {
    if (!/[\s@/.]/.test(ch) || i === 0) return;
    const d = Math.abs(i - mid);
    if (d < best) [best, cut] = [d, i];
  });
  return [chars.slice(0, cut).join("").trim(), chars.slice(cut).join("").trim()];
}

/** 一行文字：放不下就縮小，縮到太小就拆兩行。spacing 是字級的倍數 */
function Line({ text, max, size, spacing = 0, style = {} }: { text: string; max: number; size: number; spacing?: number; style?: Style }) {
  if (!text) return null;
  const gap = isAscii(text) ? Math.min(spacing, 0.04) : spacing;
  let rows = [text];
  const fit = () => Math.min(size, ...rows.map((t) => Math.floor(max / units(t, gap))));
  if (fit() < MIN) rows = halves(text);
  const px = rows.length > 1 ? Math.min(fit(), MIN + 1) : fit(); // 拆行後用小字，總高度才不會撐開
  if (rows.length > 1)
    return (
      <div style={{ display: "flex", flexDirection: "column", flexShrink: 0, whiteSpace: "nowrap", lineHeight: 1.2, fontSize: px, letterSpacing: gap * px, ...style }}>
        {rows.map((t) => (
          <div key={t} style={{ display: "flex" }}>
            {t}
          </div>
        ))}
      </div>
    );
  return (
    <div style={{ display: "flex", whiteSpace: "nowrap", flexShrink: 0, lineHeight: 1.25, fontSize: px, letterSpacing: gap * px, ...style }}>{text}</div>
  );
}

/** 直排文字：中文一字一格；純英數整行轉 90 度（一般直排書的做法） */
function Column({ text, h, size, width, gap = 0.12, style = {} }: { text: string; h: number; size: number; width: number; gap?: number; style?: Style }) {
  if (!text) return <div style={{ display: "flex", width }} />;
  if (isAscii(text)) {
    const px = Math.min(size, Math.floor(h / units(text, 0)));
    return (
      <div style={{ display: "flex", position: "relative", width, height: h, ...style }}>
        <div
          style={{
            display: "flex",
            position: "absolute",
            // 以中心旋轉：先把橫的文字框中心對到直欄中心
            left: (width - h) / 2,
            top: (h - px * 1.25) / 2,
            width: h,
            height: px * 1.25,
            fontSize: px,
            lineHeight: 1.25,
            whiteSpace: "nowrap",
            transform: "rotate(90deg)",
          }}
        >
          {text}
        </div>
      </div>
    );
  }
  const chars = [...text];
  const px = Math.min(size, Math.floor(h / (chars.length * (1 + gap))));
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width, height: h, ...style }}>
      {chars.map((ch, i) => (
        <div key={i} style={{ display: "flex", justifyContent: "center", width, height: px * (1 + gap), fontSize: px, lineHeight: 1 + gap }}>
          {ch}
        </div>
      ))}
    </div>
  );
}

/** 絕對定位的區塊 */
function At({ children, ...pos }: { children?: ReactNode } & CSSProperties) {
  return <div style={{ position: "absolute", display: "flex", flexDirection: "column", ...pos }}>{children}</div>;
}

type Props = {
  card: CardData;
  accent: AccentId;
  color: string; // 主題色
  strong: string; // 白底上看得清楚的主題色（黃改黑）
  on: string; // 主題色上的字
  site: string; // QR 連結的文字
};

function Qr({ card, px }: { card: CardData; px: number }) {
  const qr = qrSvg(lineUrl(card.line), px);
  if (!qr) return null;
  // 外層固定大小：網址長短不同時 QR 置中，版面不會跳
  return (
    <div style={{ display: "flex", width: px, height: px, alignItems: "center", justifyContent: "center", background: W }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`data:image/svg+xml;base64,${Buffer.from(qr.svg).toString("base64")}`} width={qr.size} height={qr.size} alt="" />
    </div>
  );
}

/** 電話、Email、網址：一行一個 */
function Contacts({ p, max, size, align = "flex-start", style = {} }: { p: Props; max: number; size: number; align?: string; style?: Style }) {
  const rows = [p.card.phone, p.card.email, p.site].filter(Boolean);
  if (!rows.length) return null;
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: align, gap: size * 0.22, ...style }}>
      {rows.map((r) => (
        <Line key={r} text={r} max={max} size={size} />
      ))}
    </div>
  );
}

const initial = (card: CardData) => [...(card.name || card.org)][0] ?? "";

function inkCard(p: Props) {
  const { card } = p;
  return (
    <At left={0} top={0} width={480} height={720} fontFamily={SERIF}>
      <At right={40} top={44}>
        <Column text={card.name} h={310} size={76} width={88} gap={0.14} />
      </At>
      <At right={144} top={52}>
        <Column text={card.title} h={320} size={25} width={34} gap={[...card.title].length > 11 ? 0.08 : 0.24} />
      </At>
      <At left={40} bottom={40} height={120} justifyContent="flex-end">
        <Line text={card.org} max={236} size={25} spacing={0.06} style={{ marginBottom: 8 }} />
        <Contacts p={p} max={236} size={20} />
      </At>
      <At right={36} bottom={36}>
        <Qr card={card} px={148} />
      </At>
    </At>
  );
}

function rosetteCard(p: Props) {
  const { card } = p;
  return (
    <At left={0} top={0} width={480} height={720} fontFamily={SERIF}>
      <At left={172} top={146} width={136} height={136} alignItems="center" justifyContent="center" fontSize={82} lineHeight={1}>
        {initial(card)}
      </At>
      <At left={40} top={416} width={400} alignItems="center">
        <Line text={card.name} max={400} size={62} spacing={0.16} />
        <Line text={card.title} max={400} size={25} spacing={0.14} style={{ marginTop: 4, color: p.strong }} />
      </At>
      <At left={40} top={546} width={400} height={2} background={K} />
      <At left={40} top={562} height={122} justifyContent="center">
        <Line text={card.org} max={256} size={24} spacing={0.04} style={{ marginBottom: 8 }} />
        <Contacts p={p} max={256} size={20} />
      </At>
      <At right={36} top={562}>
        <Qr card={card} px={124} />
      </At>
    </At>
  );
}

function risoCard(p: Props) {
  const { card } = p;
  return (
    <At left={0} top={0} width={480} height={720} fontFamily={SANS}>
      <At left={38} top={440}>
        <Line text={card.name} max={404} size={90} spacing={0.02} style={{ fontFamily: HEAVY, lineHeight: 1.12 }} />
      </At>
      <At left={40} bottom={32} height={130} justifyContent="space-between">
        <div style={{ display: "flex", flexDirection: "column" }}>
          <Line text={card.title} max={250} size={24} style={{ fontFamily: HEAVY }} />
          <Line text={card.org} max={250} size={19} />
        </div>
        <Contacts p={p} max={250} size={18} style={{ gap: 0 }} />
      </At>
      <At right={36} bottom={34}>
        <Qr card={card} px={128} />
      </At>
    </At>
  );
}

function leafCard(p: Props) {
  const { card } = p;
  return (
    <At left={0} top={0} width={480} height={720} fontFamily={KAI}>
      <At left={40} bottom={180}>
        <Line text={card.title} max={264} size={27} spacing={0.1} />
        <Line text={card.name} max={400} size={84} spacing={0.08} style={{ marginTop: 2 }} />
      </At>
      <At left={42} bottom={42} height={124} justifyContent="flex-end">
        <Line text={card.org} max={238} size={24} spacing={0.04} style={{ marginBottom: 8 }} />
        <Contacts p={p} max={238} size={20} />
      </At>
      <At right={36} bottom={36}>
        <Qr card={card} px={142} />
      </At>
    </At>
  );
}

function dawnCard(p: Props) {
  const { card } = p;
  return (
    <At left={0} top={0} width={480} height={720} fontFamily={SERIF}>
      <At left={40} top={458} width={400} alignItems="center">
        <Line text={card.name} max={400} size={60} spacing={0.2} style={{ marginLeft: 12 }} />
        <Line text={[card.org, card.title].filter(Boolean).join("　")} max={400} size={22} spacing={0.06} style={{ marginTop: 2 }} />
      </At>
      <At left={84} bottom={36} height={112} justifyContent="center">
        <Contacts p={p} max={190} size={20} />
      </At>
      <At right={80} bottom={36}>
        <Qr card={card} px={112} />
      </At>
    </At>
  );
}

function letterCard(p: Props) {
  const { card } = p;
  const { x, y, h, cols } = LETTER;
  const left = (i: number) => x + cols.slice(0, i).reduce((s, c) => s + c, 0);
  const seal = [...(isAscii(card.name) ? initial(card) : card.name)].slice(0, 4);
  if (seal.length === 3) seal.push("印"); // 三字姓名補「印」，方章才會滿
  const cell = seal.length === 1 ? 44 : 24;
  return (
    <At left={0} top={0} width={480} height={720} fontFamily={KAI}>
      <At left={left(5)} top={y + 22}>
        <Column text={card.org} h={h - 44} size={28} width={cols[5]} gap={0.2} />
      </At>
      <At left={left(4)} top={y + 60}>
        <Column text={card.name} h={h - 100} size={86} width={cols[4]} gap={0.14} />
      </At>
      <At left={left(3)} top={y + 60}>
        <Column text={card.title} h={h - 100} size={32} width={cols[3]} gap={0.22} />
      </At>
      {seal.length > 0 && (
        <At left={left(1) + 1} top={y + h - 84} width={56} height={56} background={p.accent === "black" ? "#BF2E23" : p.color} color={p.on} alignItems="center" justifyContent="center">
          {/* 印章由右往左讀 */}
          <div style={{ display: "flex", flexDirection: "row-reverse" }}>
            {[seal.slice(0, 2), seal.slice(2)].filter((c) => c.length).map((c, i) => (
              <div key={i} style={{ display: "flex", flexDirection: "column", justifyContent: "center" }}>
                {c.map((ch, k) => (
                  <div key={k} style={{ display: "flex", justifyContent: "center", width: cell, height: cell, fontSize: cell - 1, lineHeight: 1 }}>
                    {ch}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </At>
      )}
      <At left={30} bottom={30} height={142} justifyContent="center">
        <Contacts p={p} max={262} size={23} />
      </At>
      <At right={28} bottom={30}>
        <Qr card={card} px={142} />
      </At>
    </At>
  );
}

function topoCard(p: Props) {
  const { card } = p;
  return (
    <At left={0} top={0} width={720} height={480} fontFamily={SANS} color={p.on}>
      <At left={48} top={46}>
        <Line text={card.org} max={330} size={23} spacing={0.08} />
      </At>
      <At left={46} top={150}>
        <Line text={card.name} max={360} size={92} spacing={0.04} style={{ fontFamily: HEAVY, lineHeight: 1.15 }} />
        <Line text={card.title} max={340} size={28} spacing={0.06} style={{ marginTop: 6 }} />
      </At>
      <At left={48} bottom={42}>
        <Contacts p={p} max={330} size={21} />
      </At>
      <At right={40} bottom={40}>
        <Qr card={card} px={156} />
      </At>
    </At>
  );
}

function tileCard(p: Props) {
  const { card } = p;
  return (
    <At left={0} top={0} width={720} height={480} fontFamily={SERIF}>
      <At left={284} top={50}>
        <Line text={card.org} max={396} size={24} spacing={0.1} />
        <Line text={card.name} max={396} size={92} spacing={0.08} style={{ marginTop: 14, lineHeight: 1.2 }} />
        <Line text={card.title} max={396} size={28} spacing={0.12} style={{ marginTop: 4, color: p.strong }} />
      </At>
      <At left={284} bottom={42}>
        <Contacts p={p} max={228} size={21} />
      </At>
      <At right={36} bottom={36}>
        <Qr card={card} px={150} />
      </At>
    </At>
  );
}

function typeCard(p: Props) {
  const { card } = p;
  return (
    <At left={0} top={0} width={720} height={480} fontFamily={SERIF}>
      <At left={414} top={36} width={266}>
        <Line text={card.org} max={266} size={22} spacing={0.04} />
        <At position="relative" width={266} height={2} background={K} marginTop={10} marginBottom={8} />
        <Line text={card.name} max={266} size={62} spacing={0.08} />
        <Line text={card.title} max={266} size={25} spacing={0.06} style={{ marginTop: 2 }} />
      </At>
      <At left={414} bottom={30} width={266}>
        <Contacts p={p} max={266} size={19} style={{ marginBottom: 12 }} />
        <At position="relative" marginLeft={-10}>
          <Qr card={card} px={126} />
        </At>
      </At>
    </At>
  );
}

function decoCard(p: Props) {
  const { card } = p;
  return (
    <At left={0} top={0} width={720} height={480} fontFamily={SANS} color={W}>
      <At left={48} top={72} width={312} height={336} alignItems="center" justifyContent="center">
        <Line text={card.org} max={300} size={21} spacing={0.12} />
        <At position="relative" width={9} height={9} background="#FFFF38" transform="rotate(45deg)" marginTop={24} marginBottom={14} />
        <Line text={card.name} max={300} size={72} spacing={0.12} style={{ fontFamily: SERIF }} />
        <Line text={card.title} max={300} size={25} spacing={0.14} style={{ color: "#FFFF38", marginTop: 4 }} />
        <At position="relative" width={9} height={9} background="#FFFF38" transform="rotate(45deg)" marginTop={20} marginBottom={24} />
        <Contacts p={p} max={300} size={20} align="center" />
      </At>
      <At left={DECO.cx - 87} top={DECO.cy - 87}>
        <Qr card={card} px={174} />
      </At>
    </At>
  );
}

function ticketCard(p: Props) {
  const { card } = p;
  const field = (label: string, text: string, max: number) =>
    text ? (
      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", fontSize: 15, letterSpacing: 2, color: p.strong }}>{label}</div>
        <Line text={text} max={max} size={22} />
      </div>
    ) : null;
  return (
    <At left={0} top={0} width={720} height={480} fontFamily={MONO}>
      <At left={52} top={46}>
        <Line text={card.org} max={400} size={26} spacing={0.06} style={{ fontFamily: HEAVY }} />
      </At>
      <At left={52} top={242}>
        <Line text={card.name} max={400} size={78} spacing={0.06} style={{ fontFamily: HEAVY, lineHeight: 1.15 }} />
      </At>
      <At left={52} bottom={48} flexDirection="row" gap={24}>
        {field("職稱", card.title, card.phone ? 210 : 400)}
        {field("電話", card.phone, card.title ? 170 : 400)}
      </At>
      <At left={518} top={62} width={166} height={360} alignItems="center" justifyContent="space-between">
        <Qr card={card} px={160} />
        <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", width: 156, gap: 10 }}>
          {field("信箱", card.email, 156)}
          {field(qrKind(card.line) || "網站", p.site.replace(/^LINE /, ""), 156)}
        </div>
      </At>
    </At>
  );
}

function seaCard(p: Props) {
  const { card } = p;
  return (
    <At left={0} top={0} width={720} height={480} fontFamily={SERIF} color={W}>
      <At left={48} top={44}>
        <Line text={card.name} max={330} size={78} spacing={0.12} style={{ lineHeight: 1.2 }} />
        <Line text={card.title} max={330} size={27} spacing={0.12} style={{ marginTop: 6 }} />
      </At>
      <At left={48} bottom={40}>
        <Line text={card.org} max={290} size={24} spacing={0.06} style={{ marginBottom: 8 }} />
        <Contacts p={p} max={290} size={21} />
      </At>
      <At right={36} bottom={36}>
        <Qr card={card} px={130} />
      </At>
    </At>
  );
}

const LAYOUTS: Record<StudioTemplateId, (p: Props) => ReactElement> = {
  "p-ink": inkCard,
  "p-rosette": rosetteCard,
  "p-riso": risoCard,
  "p-leaf": leafCard,
  "p-dawn": dawnCard,
  "p-letter": letterCard,
  "l-topo": topoCard,
  "l-tile": tileCard,
  "l-type": typeCard,
  "l-deco": decoCard,
  "l-ticket": ticketCard,
  "l-sea": seaCard,
};

export async function renderStudio(card: CardData, id: StudioTemplateId, accent: AccentId): Promise<Buffer> {
  const [w, h] = isLandscape(id) ? [720, 480] : [480, 720];
  const color = ACCENTS.find((a) => a.id === accent)?.color ?? K;
  const full = lineLabel(card.line, 120);
  const site = full.length > 28 ? "" : full; // 網址太長就不印，掃 QR 就好
  const props: Props = {
    card,
    accent,
    color,
    strong: accent === "yellow" ? K : color,
    on: accent === "yellow" ? K : W,
    site: site && qrKind(card.line) === "LINE" ? `LINE ${site}` : site,
  };

  const latin = isAscii(initial(card));

  // 英數字型固定取整組，中文字型只取這張名片用到的字；兩邊都去掉重複，方便快取
  const ascii = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join("");
  const text = [...new Set(`${Object.values(card).join("")}${site}職稱電話信箱網站印LINE　…${ascii}`)].sort().join("");
  const [image, ...fonts] = await Promise.all([
    art(id, accent),
    ...FONTS.map(async (f) => ({
      name: f.name,
      data: await loadFont(f.latin ? ascii : text, f.weight, f.family),
      weight: 400 as const,
      style: "normal" as const,
    })),
  ]);

  // eslint-disable-next-line @next/next/no-img-element
  const picture = <img src={image} width={w} height={h} style={{ position: "absolute", left: 0, top: 0 }} alt="" />;
  const el = (
    <div style={{ display: "flex", position: "relative", width: w, height: h, background: W, color: K, overflow: "hidden" }}>
      {id === "l-type" && (
        <At left={0} top={0} width={388} height={480} overflow="hidden">
          <At left={latin ? -40 : -96} top={latin ? -120 : -58} width={560} height={700} color={color} fontFamily={SERIF} fontSize={latin ? 620 : 500} lineHeight={1.12}>
            {initial(card)}
          </At>
        </At>
      )}
      {picture}
      {LAYOUTS[id](props)}
    </div>
  );
  const img = new ImageResponse(el, { width: w, height: h, fonts });
  return Buffer.from(await img.arrayBuffer());
}
