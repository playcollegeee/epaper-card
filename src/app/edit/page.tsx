import type { Metadata } from "next";
import Editor from "./Editor";

export const metadata: Metadata = { title: "編輯名片｜電子紙名片" };

export default function EditPage() {
  return (
    <main>
      <h1>編輯名片</h1>
      <p className="note">選版型和主題色，右邊會即時模擬六色電子紙的樣子。3.7 吋有直式、橫式共 12 種版型。</p>
      <Editor />
    </main>
  );
}
