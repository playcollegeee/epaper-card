import Link from "next/link";
import { DEMO_CARD } from "@/lib/card";
import RefreshCard from "./RefreshCard";

const q = (style: string, accent: string) =>
  `/api/preview?${new URLSearchParams({ ...DEMO_CARD, panel: "370", style, accent })}`;

const STYLES = [
  { style: "p-block", accent: "red", label: "直式・大色塊", ratio: "480 / 720" },
  { style: "p-vertical", accent: "green", label: "直式・直書", ratio: "480 / 720" },
  { style: "l-editorial", accent: "blue", label: "橫式・雜誌大字", ratio: "720 / 480" },
];

const FAQ = [
  ["需要下載 App 嗎？", "不用。用手機或電腦打開這個網站就能編輯，名片第一次連 Wi-Fi 也是用手機瀏覽器設定。"],
  ["換一次畫面要多久？", "大約 30 秒。電子紙換畫面時會閃幾下，接著顏色一層層出現，這是正常的。"],
  ["沒有 Wi-Fi 的地方能用嗎？", "畫面會一直顯示，只是換內容時需要連上 Wi-Fi，可以用手機分享網路。"],
  ["顏色跟螢幕上看到的一樣嗎？", "電子紙的顏色比較柔和，像印在紙上。編輯頁的預覽已經模擬過六色效果，看到的就接近實際樣子。"],
];

export default function Home() {
  return (
    <main>
      <header className="hero">
        <div>
          <h1>一張會換內容的紙</h1>
          <p className="lead">
            在網站上寫好名片，按一下卡片上的按鍵，約 30 秒後就換上新畫面。換好之後不用電，畫面會一直留在紙上。
          </p>
          <div className="cta">
            <Link className="btn" href="/edit">
              做一張我的名片
            </Link>
            <a className="btn ghost" href="#how">
              看怎麼運作
            </a>
          </div>
        </div>
        <RefreshCard src={q("p-minimal", "red")} alt="電子紙名片範例：林雨晴，品牌設計師" ratio="480 / 720" tilt replay />
      </header>

      <section id="how">
        <h2>三個步驟換好名片</h2>
        <p className="sub">第一次使用時，先用手機幫名片連上 Wi-Fi。之後每次換內容都只要下面三步。</p>
        <ol className="steps">
          <li>
            <b>一</b>
            <h3>在網站上寫內容</h3>
            <p>填姓名、職稱、聯絡方式，挑一個版型，旁邊會直接顯示印在紙上的樣子。</p>
          </li>
          <li>
            <b>二</b>
            <h3>按一下名片的按鍵</h3>
            <p>名片會連上網路，把新畫面下載下來。</p>
          </li>
          <li>
            <b>三</b>
            <h3>等大約 30 秒</h3>
            <p>畫面會閃幾下再上色，這是電子紙換畫面的正常過程。</p>
            <span className="seal">換好了</span>
          </li>
        </ol>
      </section>

      <section id="styles">
        <h2>直的、橫的，二十四種版型</h2>
        <p className="sub">換版型、換主題色都只要點一下，不用重印。</p>
        <div className="styles">
          {STYLES.map((s) => (
            <figure key={s.style} className="style">
              <div className="device mini">
                <div className="screen" style={{ aspectRatio: s.ratio }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={q(s.style, s.accent)} alt={`${s.label}版型範例`} loading="lazy" />
                </div>
              </div>
              <figcaption>{s.label}</figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section>
        <h2>電子紙好在哪裡</h2>
        <p className="sub">它不是螢幕，是一張能重新上色的紙。</p>
        <dl className="facts">
          <div>
            <dt>不插電也看得到</dt>
            <dd>畫面換好後就不再用電，放在抽屜裡很久，拿出來還是一樣。</dd>
          </div>
          <div>
            <dt>在陽光下更清楚</dt>
            <dd>電子紙靠反光顯示，跟紙一樣，越亮越好讀，也不刺眼。</dd>
          </div>
          <div>
            <dt>黑白黃紅藍綠六色</dt>
            <dd>六種顏色交錯排列，就能做出漸層與插圖。</dd>
          </div>
          <div>
            <dt>不用安裝 App</dt>
            <dd>用手機或電腦的瀏覽器就能編輯，換內容只要按一下。</dd>
          </div>
        </dl>
      </section>

      <section id="faq">
        <h2>常見問題</h2>
        <div className="faq">
          {FAQ.map(([q, a]) => (
            <details key={q}>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </section>
    </main>
  );
}
