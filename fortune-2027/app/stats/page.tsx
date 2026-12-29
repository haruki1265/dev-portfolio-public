"use client";

// 使われた数を見るページ（作った人用）。STATS_KEY を設定したときは、?key=... を付けて開く。
import { useEffect, useState } from "react";
import type { Stats } from "@/lib/counter";

export default function StatsPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const key = new URLSearchParams(window.location.search).get("key") ?? "";
    fetch(`/api/count?key=${encodeURIComponent(key)}`, { cache: "no-store" })
      .then(async (r) => {
        if (!r.ok) throw new Error(r.status === 401 ? "鍵が違います（?key= を付けて開いてください）" : "読み込めませんでした");
        setStats(await r.json());
      })
      .catch((e: Error) => setError(e.message));
  }, []);

  if (error) return <main className="app"><p className="error">{error}</p></main>;
  if (!stats) return <main className="app"><p>読み込み中…</p></main>;

  const { totals } = stats;
  const played = totals.fortune + totals.omikuji + totals.tarot;
  const shareRate = played ? Math.round((totals.share / played) * 100) : 0;

  return (
    <main className="app">
      <header className="hero small">
        <h1>使われた数</h1>
        <p>保存先：{stats.store === "redis" ? "Upstash Redis" : "メモリ（手元の確認用。再起動で消えます）"}</p>
      </header>
      <section className="nums">
        <div className="box main"><span className="label">2027年の運勢</span><span className="num">{totals.fortune}</span></div>
        <div className="box main"><span className="label">おみくじ</span><span className="num">{totals.omikuji}</span></div>
        <div className="box main"><span className="label">タロット</span><span className="num">{totals.tarot}</span></div>
        <div className="box"><span className="label">シェアボタンが押された回数</span><span className="num">{totals.share}</span></div>
        <div className="box"><span className="label">開かれた回数</span><span className="num">{totals.view}</span></div>
      </section>
      <section className="box">
        <span className="label">占い・おみくじ・タロットの合計のうち、シェアされた割合（目安）</span>
        <p className="num">{shareRate}%</p>
        <p className="note">
          内訳：シェア画面 {stats.shareByMethod.native ?? 0}・X {stats.shareByMethod.x ?? 0}・LINE {stats.shareByMethod.line ?? 0}・コピー {stats.shareByMethod.copy ?? 0}・画像 {stats.shareByMethod.image ?? 0}。
          同じ人が何度押しても数えます（人を見分ける情報は取っていないため）。
        </p>
      </section>
      <section className="box">
        <span className="label">日ごと（日本時間・直近14日）</span>
        <table>
          <thead><tr><th>日付</th><th>開いた</th><th>運勢</th><th>くじ</th><th>タロット</th><th>シェア</th></tr></thead>
          <tbody>
            {stats.daily.map((d) => (
              <tr key={d.date}><td>{d.date}</td><td>{d.view}</td><td>{d.fortune}</td><td>{d.omikuji}</td><td>{d.tarot}</td><td>{d.share}</td></tr>
            ))}
          </tbody>
        </table>
      </section>
    </main>
  );
}
