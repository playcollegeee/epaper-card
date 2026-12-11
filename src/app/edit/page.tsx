import type { Metadata } from "next";
import Editor from "./Editor";

export const metadata: Metadata = { title: "編輯名片｜電子紙名片" };

export default function EditPage() {
  return (
    <main>
      <h1>編輯名片</h1>
      <p className="note">右邊是模擬 1.54 吋六色電子紙的樣子，顏色以實機色卡校正。</p>
      <Editor />
    </main>
  );
}
