"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { localToday } from "@/lib/dates";
import { monthOf, postDue } from "@/lib/spending";
import { ConflictError, type Store } from "@/lib/store";
import type { AppData, Spending } from "@/lib/types";
import Home from "./Home";
import Spendings from "./Spendings";
import SubscManager from "./SubscManager";

/** 今日の日付。日をまたいで開いたままでも、数え直す。 */
function useToday(): string {
  const [today, setToday] = useState(() => localToday());
  useEffect(() => {
    const update = () => setToday(localToday());
    const timer = window.setInterval(update, 60_000);
    document.addEventListener("visibilitychange", update);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  return today;
}

const TABS = [
  { hash: "#home", label: "ホーム" },
  { hash: "#spending", label: "支出" },
  { hash: "#subsc", label: "サブスク" },
] as const;

/** 開いている画面。アドレスに入れて、戻るボタンやスマホのブックマークでも使えるようにする */
function useTab() {
  const hash = useSyncExternalStore(
    (onChange) => {
      window.addEventListener("hashchange", onChange);
      return () => window.removeEventListener("hashchange", onChange);
    },
    () => window.location.hash,
  );
  return TABS.find((t) => t.hash === hash)?.hash ?? "#home";
}

const SERVER_DOWN =
  process.env.NEXT_PUBLIC_STORAGE === "browser"
    ? "このブラウザに保存できませんでした。プライベートモードや、ブラウザの保存の設定を確かめてください。"
    : "PC のアプリとつながらず、読み書きができません。PC ではデスクトップのアイコンから開き直してください。スマホでは、PC がスリープしていないかを確かめてください。";
const CHANGED = "ほかの画面で変わっていたので、最新の内容に読み直しました。いまの操作は保存していないので、もう一度行ってください。";

export default function MoneyApp({ store, initial }: { store: Store; initial: AppData }) {
  const [data, setData] = useState<AppData>(initial);
  const [notice, setNotice] = useState("");
  const tab = useTab();
  const today = useToday();
  // 選んだ月。null なら今月（日をまたいで月が変わったら、一緒に進む）
  const [pickedMonth, setPickedMonth] = useState<string | null>(null);
  const month = pickedMonth ?? monthOf(today);
  const setMonth = (m: string) => setPickedMonth(m === monthOf(today) ? null : m);

  // 下のほうで切り替えても、次の画面は上から見せる
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [tab]);

  // 別の画面で変えた内容を、この画面に戻ってきたときに取り込む。スマホでは focus が来ないことがあるので、両方を見る
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState !== "visible") return;
      store.load().then(
        (loaded) => loaded && setData(loaded.data),
        () => setNotice(SERVER_DOWN),
      );
    };
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [store]);

  /** 専用の窓には再読み込みのボタンがないので、画面から読み直す。止まっているときは、エラーの画面に移らず知らせる */
  function reload() {
    store.load().then(
      () => window.location.reload(),
      () => setNotice(SERVER_DOWN),
    );
  }

  function commit(change: Partial<AppData>, message = "") {
    // 今日払うものを登録したときも、すぐに支出へ入れる
    const next = postDue({ ...data, ...change }, today);
    setData(next);
    setNotice("");
    store.save(next).then(
      () => message && setNotice(message),
      (error: unknown) => {
        if (!(error instanceof ConflictError)) return setNotice(SERVER_DOWN);
        if (error.current) setData(error.current);
        setNotice(CHANGED);
      },
    );
  }

  /** 支出を1件保存する。保存できたと分かってから画面に出し、できなければ理由を返す（できたら空） */
  async function saveSpending(s: Spending): Promise<string> {
    const exists = data.spendings.some((x) => x.id === s.id);
    const next = { ...data, spendings: exists ? data.spendings.map((x) => (x.id === s.id ? s : x)) : [...data.spendings, s] };
    setNotice("");
    try {
      await store.save(next);
      setData(next);
    } catch (error) {
      if (!(error instanceof ConflictError)) return SERVER_DOWN;
      if (error.current) setData(error.current);
      // 返事だけが届かず、実は保存できていたときは、もう一度入れなくてよい
      const saved = error.current?.spendings.find((x) => x.id === s.id);
      if (JSON.stringify(saved) !== JSON.stringify(s)) return CHANGED;
    }
    return "";
  }

  return (
    <main className="app">
      <header className="top">
        <h1>サブスク・支出管理</h1>
        <nav className="tabs" aria-label="画面の切り替え">
          {TABS.map((t) => (
            <a key={t.hash} href={t.hash} aria-current={t.hash === tab ? "page" : undefined}>{t.label}</a>
          ))}
        </nav>
        <button className="btn" onClick={reload} title="最新の内容に読み直す">↻ 更新</button>
      </header>

      {notice && (
        <p className="notice" role="status">
          {notice} <button className="link" onClick={() => setNotice("")}>閉じる</button>
        </p>
      )}

      {tab === "#home" && <Home spendings={data.spendings} month={month} today={today} onMonth={setMonth} />}
      {tab === "#spending" && (
        <Spendings
          spendings={data.spendings}
          month={month}
          today={today}
          onMonth={setMonth}
          onSave={saveSpending}
          onDelete={(s) => commit({ spendings: data.spendings.filter((x) => x.id !== s.id) }, "支出を1件削除しました")}
        />
      )}
      {tab === "#subsc" && <SubscManager subs={data.subscriptions} today={today} onChange={(subscriptions, message) => commit({ subscriptions }, message)} />}

      <p className="meta">
        {process.env.NEXT_PUBLIC_STORAGE === "browser"
          ? "データはこのブラウザの中にだけ保存されます（サーバーには送りません）。ブラウザのデータを消すと、記録も消えます。"
          : "データは PC の中のファイルにだけ保存されます。"}
      </p>
    </main>
  );
}
