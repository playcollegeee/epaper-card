import type { Metadata } from "next";
import Editor from "./Editor";

export const metadata: Metadata = { title: "編輯名片｜電子紙名片" };

export default function EditorPage() {
  return (
    <main>
      <h1 style={{ textAlign: "center", margin: "24px 0 0" }}>編輯電子紙名片</h1>
      <Editor />
    </main>
  );
}
