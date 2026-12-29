"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { STORAGE_KEY, parseData } from "@/lib/storage";
import { createStore } from "@/lib/store";
import type { AppData } from "@/lib/types";
import SubscManager from "./SubscManager";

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
  const store = useMemo(() => createStore((...args) => window.fetch(...args)), []);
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

  if (initial) return <SubscManager store={store} initial={initial} />;
  if (!failed) return <p className="loading">読み込み中…</p>;
  return (
    <div className="loading" role="alert">
      <p>データを読み込めませんでした。デスクトップのアイコンから開き直してください。</p>
      <p><button className="btn" onClick={() => void load()}>もう一度読み込む</button></p>
    </div>
  );
}
