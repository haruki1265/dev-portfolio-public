"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { STORAGE_KEY, parseData } from "@/lib/storage";
import { createStore } from "@/lib/store";
import { browserRequest } from "@/lib/browserRequest";
import type { AppData } from "@/lib/types";
import MoneyApp from "./MoneyApp";

/** スマホから開いて PC が眠っているとき、返事を待ち続けないようにする */
const TIMEOUT_MS = 15_000;

/** 公開版（Vercel）では、データをサーバーに置かず、このブラウザの中だけに保存する */
const BROWSER_ONLY = process.env.NEXT_PUBLIC_STORAGE === "browser";

/** 前の版が、このブラウザの中に保存していたデータ */
function browserData(): AppData | null {
  try {
    const { data } = parseData(window.localStorage.getItem(STORAGE_KEY) ?? "");
    return data.subscriptions.length > 0 ? data : null;
  } catch {
    return null;
  }
}

export default function Loader() {
  const store = useMemo(
    () =>
      createStore(
        BROWSER_ONLY
          ? browserRequest(window.localStorage)
          : (url, init) => window.fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) }),
      ),
    [],
  );
  const [initial, setInitial] = useState<AppData | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    try {
      const loaded = await store.load();
      if (!loaded) return;
      const old = loaded.exists ? null : browserData();
      if (old) await store.save(old);
      setInitial(old ?? loaded.data);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [store]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 読み終わってから画面に出す
    void load();
  }, [load]);

  if (initial) return <MoneyApp store={store} initial={initial} />;
  if (!failed) return <p className="loading">読み込み中…</p>;
  return (
    <div className="loading" role="alert">
      <p>
        データを読み込めませんでした。
        {BROWSER_ONLY
          ? "プライベートモードや、ブラウザの保存の設定を確かめてください。"
          : "PC ではデスクトップのアイコンから開き直してください。スマホでは、PC がスリープしていないかを確かめてください。"}
      </p>
      <p><button className="btn" onClick={() => void load()}>もう一度読み込む</button></p>
    </div>
  );
}
