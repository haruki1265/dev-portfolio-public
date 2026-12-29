"use client";

import { useEffect, useState } from "react";
import { track } from "@/lib/track";

/** 結果のシェアのボタン。make は結果を画像にする関数。結果が変わるたびに key を変えて作り直す */
export function Share({ title, text, path, make }: { title: string; text: string; path: string; make: () => Promise<File> }) {
  const [copied, setCopied] = useState(false);
  const [image, setImage] = useState<{ file: File; url: string } | null>(null);
  const [failed, setFailed] = useState(false);

  // 画像は、結果が出たらすぐ作っておく（iPhone は、ボタンを押してから時間がたつとシェア画面を開けない）
  useEffect(() => {
    let stale = false;
    let made = "";
    make().then((file) => {
      if (stale) return;
      made = URL.createObjectURL(file);
      setImage({ file, url: made });
    }).catch(() => { if (!stale) setFailed(true); });
    return () => {
      stale = true;
      if (made) URL.revokeObjectURL(made);
    };
  }, [make]);

  const url = window.location.origin + path; // 結果が出たあと（ブラウザの中）だけで使う部品

  async function shareNative() {
    track({ event: "share", method: "native" });
    const data = { title, text: `${text} ${url}` };
    const files = image ? [image.file] : [];
    try {
      await navigator.share(image && navigator.canShare?.({ files }) ? { ...data, files } : data);
    } catch {}
  }
  function open(method: "x" | "line") {
    track({ event: "share", method });
    const href =
      method === "x"
        ? `https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`
        : `https://line.me/R/share?text=${encodeURIComponent(`${text} ${url}`)}`;
    window.open(href, "_blank", "noopener,noreferrer");
  }
  async function copy() {
    track({ event: "share", method: "copy" });
    try {
      await navigator.clipboard.writeText(`${text} ${url}`);
      setCopied(true);
    } catch {}
  }

  return (
    <div className="btns" aria-label="シェア">
      {typeof navigator.share === "function" && <button className="btn" onClick={shareNative}>シェアする</button>}
      {image ? (
        <a className="btn" href={image.url} download={image.file.name} onClick={() => track({ event: "share", method: "image" })}>画像を保存</a>
      ) : (
        <button className="btn" disabled>{failed ? "画像を作れませんでした" : "画像を作っています…"}</button>
      )}
      <button className="btn sub" onClick={() => open("x")}>X でシェア</button>
      <button className="btn sub" onClick={() => open("line")}>LINE で送る</button>
      <button className="btn sub" onClick={copy}>{copied ? "コピーしました" : "文をコピー"}</button>
    </div>
  );
}
