import type { Metadata } from "next";
import Editor from "./Editor";

export const metadata: Metadata = { title: "編輯名片｜電子紙名片" };

export default function EditPage() {
  return (
    <main className="editpage">
      <h1 className="pagetitle">編輯名片</h1>
      <p className="sub">選版型和主題色，旁邊會即時模擬六色電子紙的樣子。</p>
      <Editor />
    </main>
  );
}
