// 使われた回数をサーバーに知らせる（ブラウザ側）。送るのは「何が起きたか」だけ。
// 失敗しても画面には何も出さない（占いの邪魔をしない）。

type Event = { event: "view" | "fortune" | "omikuji" | "tarot"; method?: never } | { event: "share"; method: "native" | "x" | "line" | "copy" | "image" };

export function track(e: Event) {
  try {
    const body = JSON.stringify(e);
    // ページを離れる直前でも届くように sendBeacon を先に使う
    if (typeof navigator !== "undefined" && navigator.sendBeacon) {
      const ok = navigator.sendBeacon("/api/count", new Blob([body], { type: "application/json" }));
      if (ok) return;
    }
    void fetch("/api/count", { method: "POST", body, headers: { "Content-Type": "application/json" }, keepalive: true }).catch(() => {});
  } catch {
    // 何もしない
  }
}
