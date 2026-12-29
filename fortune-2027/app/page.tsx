"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Nav } from "@/components/Nav";
import { Share } from "@/components/Share";
import { PeekingSheep, SheepScene } from "@/components/Sheep";
import { Dots } from "@/components/Sky";
import { parseBirthDate } from "@/lib/astro";
import { type Fortune, buildFortune, shareText } from "@/lib/fortune";
import { cardFile } from "@/lib/card-image";
import { POSES, SKIES } from "@/lib/sheep";
import { track } from "@/lib/track";

/** 5段階の★。読み上げでは「5段階で4」と読む */
function Score({ value }: { value: number }) {
  return (
    <span className="stars" role="img" aria-label={`5段階で${value}`}>
      <span>{"★".repeat(value)}</span>
      <span className="off">{"★".repeat(5 - value)}</span>
    </span>
  );
}

export default function Home() {
  const [birth, setBirth] = useState("");
  const [nickname, setNickname] = useState("");
  const [error, setError] = useState("");
  const [fortune, setFortune] = useState<Fortune | null>(null);
  const [run, setRun] = useState(0); // 占った回数。シェアの部品を作り直す目印
  const resultRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (fortune) resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [fortune]);

  const make = useCallback(() => cardFile(fortune!), [fortune]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const b = parseBirthDate(birth);
    if (!b) {
      setError("生年月日を正しく入れてください（例：2004-06-15）");
      return;
    }
    setError("");
    // 計算はこの端末の中だけ。生年月日はどこにも送らない
    setFortune(buildFortune(b, { nickname }));
    setRun((n) => n + 1);
    track({ event: "fortune" });
  }

  return (
    <main className="app">
      <header className="hero">
        <Dots />
        <Nav here="/" />
        <h1>2027年の占い</h1>
        <p>生年月日を入れるだけ。九星・数秘術・星座・四柱推命・干支・マヤ暦の6つで、あなたの2027年を占います。</p>
        <PeekingSheep />
      </header>

      <form className="box form" onSubmit={submit}>
        <label className="field">
          <span>生年月日</span>
          <input type="date" required min="1920-01-01" max={new Date().toISOString().slice(0, 10)}
            value={birth} onChange={(e) => setBirth(e.target.value)} />
        </label>
        <label className="field">
          <span>ニックネーム<small>任意・結果カードに出ます</small></span>
          <input type="text" maxLength={12} placeholder="例：はる" value={nickname} onChange={(e) => setNickname(e.target.value)} />
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="btns">
          <button className="btn big" type="submit">2027年を占う</button>
        </div>
        <p className="note">入れた内容はこの端末の中だけで計算し、サーバーには送りません。数えているのは「開かれた」「占われた・引かれた」「シェアされた」回数だけです。</p>
      </form>

      {fortune && (
        <div ref={resultRef} className="result">
          {/* シェアしやすい結果カード（スクショしてもそのまま使える形） */}
          <section className="card" aria-label="結果カード" style={{ background: `linear-gradient(${POSES[fortune.keywords[0]].bg.join(",")})` }}>
            <p className="who">{fortune.nickname ? `${fortune.nickname}さん` : "あなた"}の2027年は</p>
            <SheepScene words={fortune.keywords} zodiac={fortune.zodiac} />
            {/* 言葉の長さに合わせて、1行に収まる大きさにする */}
            <h2 className="keyword" style={{ "--n": fortune.keywords.join("").length } as React.CSSProperties}>
              <span>{fortune.keywords[0]}</span><i>×</i><span>{fortune.keywords[1]}</span>
            </h2>
            <ul className="tags">
              <li>{fortune.zodiac}</li>
              <li>運命数 {fortune.lifePath}</li>
              <li>{fortune.star}</li>
            </ul>
            <div className="scores">
              {fortune.categories.map((c) => (
                <div key={c.label}><b>{c.label}</b><Score value={c.score} /></div>
              ))}
            </div>
            <div className="lucky">
              <div><b>ラッキーカラー</b><span>{fortune.lucky.color}</span></div>
              <div><b>ラッキーアイテム</b><span>{fortune.lucky.item}</span></div>
              <div><b>動きやすい月</b><span>{fortune.lucky.months}</span></div>
            </div>
            <p className="site">2027年の占い（占いは娯楽です）</p>
          </section>

          <Share key={run} title="2027年の占い" text={shareText(fortune)} path="/" make={make} />
          <p className="note">画像にも文にも、生年月日は入りません。画像はこの端末の中で作ります。</p>

          <section className="bento">
            <article className="box wide">
              <h3>カードのひつじの意味</h3>
              <p>「{fortune.keywords[0]}」は、{POSES[fortune.keywords[0]].note}。「{fortune.keywords[1]}」で、{SKIES[fortune.keywords[1]].note}。</p>
            </article>
            {fortune.categories.map((c, i) => (
              <article className={`box${i === 0 ? " wide" : ""}`} key={c.label}>
                <h3>{c.label} <Score value={c.score} /></h3>
                <p>{c.text}</p>
              </article>
            ))}

            <article className="box wide">
              <h3>マヤ暦でみるあなた</h3>
              <p><b>{fortune.maya.name}</b>（KIN {fortune.maya.kin}・音{fortune.maya.tone}）。{fortune.maya.nature}。得意なことは「{fortune.maya.gift}」。</p>
              <p>2027年のひとこと：{fortune.maya.hint}。</p>
              <p className="note">マヤ暦は良い悪いを決めない占いなので、★の数には入れていません。</p>
            </article>

            <article className="box wide">
              <h3>月ごとの運勢</h3>
              <ol className="months">
                {fortune.months.map((m) => (
                  <li key={m.month} className={m.energy === 5 ? "best" : undefined}>
                    <b>{m.month}月</b>
                    <span className="bar" role="img" aria-label={`動きやすさは5段階で${m.energy}`}><i style={{ width: `${m.energy * 20}%` }} /></span>
                    <span>{m.text}<small>{m.hint}</small></span>
                  </li>
                ))}
              </ol>
              <p className="note">棒は動きやすさ。九星の月は、毎月4〜8日ごろに切り替わります。</p>
            </article>

            <article className="box wide">
              <h3>2027年にするとよいこと</h3>
              <ul className="list">{fortune.actions.todo.map((t) => <li key={t}>{t}</li>)}</ul>
            </article>
            <article className="box">
              <h3>気をつけること</h3>
              <p>{fortune.actions.care}</p>
            </article>
            <article className="box">
              <h3>吉方位</h3>
              <p>{fortune.actions.directions.join("・")}</p>
              <p className="note">旅行やお出かけの参考に。九星気学の一年の盤から。</p>
            </article>

            <article className="box wide">
              <h3>なぜこの結果？</h3>
              <dl className="readings">
                {fortune.readings.map((r) => (
                  <div key={r.name}>
                    <dt>{r.name}<b>{r.value}</b></dt>
                    <dd>{r.text}<small>{r.how}</small></dd>
                  </div>
                ))}
              </dl>
              <details>
                <summary>★の数の決まり方</summary>
                <ul className="list">{fortune.categories.map((c) => <li key={c.label}><b>{c.label}</b>：{c.why}</li>)}</ul>
              </details>
              <p><Link href="/about">占いの根拠と、読み比べたサイト</Link></p>
            </article>
          </section>
        </div>
      )}

      <p className="disclaimer">占いは娯楽です。大事なことは、占いだけで決めないでくださいね。<br /><Link href="/about">占いの根拠</Link></p>
    </main>
  );
}
