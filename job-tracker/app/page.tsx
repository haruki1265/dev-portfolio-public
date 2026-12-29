"use client";

import dynamic from "next/dynamic";

// データはブラウザの localStorage にあるので、画面はブラウザの中でだけ組み立てる
const JobTracker = dynamic(() => import("@/components/JobTracker"), {
  ssr: false,
  loading: () => <p className="loading">読み込み中…</p>,
});

export default function Page() {
  return <JobTracker />;
}
