"use client";

import dynamic from "next/dynamic";

// データはブラウザの localStorage にあるので、画面はブラウザの中でだけ組み立てる
const StudyApp = dynamic(() => import("@/components/StudyApp"), {
  ssr: false,
  loading: () => <p className="loading">読み込み中…</p>,
});

export default function Page() {
  return <StudyApp />;
}
