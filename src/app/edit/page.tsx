import type { Metadata } from "next";
import Editor from "./Editor";

export const metadata: Metadata = { title: "編輯名片｜電子紙名片" };

export default function EditPage() {
  return (
    <main>
      <h1>編輯名片</h1>
      <p className="note">右邊是模擬六色電子紙的樣子。3.7 吋有直式、橫式共 6 種版型可選，也可以選 1.54 吋。</p>
      <Editor />
    </main>
  );
}
