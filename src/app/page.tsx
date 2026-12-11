import Link from "next/link";

export default function Home() {
  return (
    <main style={{ maxWidth: 640, margin: "64px auto", padding: "0 24px", lineHeight: 1.7 }}>
      <h1>電子紙名片</h1>
      <p>六色電子紙名片：在網頁編輯內容，按一下名片上的按鍵就會更新，平常不耗電。</p>
      <p>
        <Link href="/editor">開始編輯名片 →</Link>
      </p>
    </main>
  );
}
