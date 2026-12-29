"use client";

import dynamic from "next/dynamic";

// データと今日の日付は開いたときに決まるので、画面はブラウザの中でだけ組み立てる
const Loader = dynamic(() => import("@/components/Loader"), {
  ssr: false,
  loading: () => <p className="loading">読み込み中…</p>,
});

export default function Page() {
  return <Loader />;
}
