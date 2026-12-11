import Link from "next/link";

export default function Home() {
  return (
    <>
      <div className="bar" aria-hidden>
        <span style={{ background: "var(--yellow)" }} />
        <span style={{ background: "var(--green)" }} />
        <span style={{ background: "var(--red)" }} />
        <span style={{ background: "var(--blue)" }} />
      </div>
      <main>
        <h1>電子紙名片</h1>
        <p>在網頁上編輯名片，按一下名片上的按鍵，大約 30 秒就換成新內容。平常不耗電，畫面會一直保留。</p>
        <p>
          <Link className="btn" href="/edit">
            開始編輯名片
          </Link>
        </p>

        <h2>使用方式</h2>
        <ol className="steps">
          <li>第一次使用：長按名片按鍵，用手機連上名片的設定熱點，輸入 Wi-Fi 並綁定帳號。</li>
          <li>在這個網站編輯姓名、職稱、LINE，右邊會即時顯示電子紙上的樣子。</li>
          <li>按「發布」，再按一下名片上的按鍵，名片就會下載新內容並刷新。</li>
        </ol>
        <p className="note">目前是開發版：還沒有帳號功能，發布要用管理金鑰；也可以先試編輯預覽，或下載面板檔用開發板測試。</p>
      </main>
    </>
  );
}
