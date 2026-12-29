"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Nav } from "@/components/Nav";
import { Share } from "@/components/Share";
import { Dots } from "@/components/Sky";
import { jstDate } from "@/lib/date";
import { ITEMS, OMIKUJI, kanjiNo, omikujiShareText } from "@/lib/omikuji";
import { omikujiFile } from "@/lib/omikuji-image";
import { randomInt } from "@/lib/random";
import { MOODS, kujiBox, omikujiSheep } from "@/lib/scenes";
import { track } from "@/lib/track";

// 今日引いた番号は、この端末の中（localStorage）だけに残す。使えない端末では、ページを開いている間だけ覚える
const KEY = "omikuji";
let remembered = "";
const listeners = new Set<() => void>();
function subscribe(f: () => void) {
  listeners.add(f);
  return () => { listeners.delete(f); };
}
/** 今日引いた番号。まだなら 0 */
function todaysNo(): number {
  let saved = remembered;
  try {
    saved = localStorage.getItem(KEY) ?? remembered;
  } catch {}
  const [date, no] = saved.split(":");
  return date === jstDate() && OMIKUJI[Number(no) - 1] ? Number(no) : 0;
}
function save(no: number) {
  remembered = `${jstDate()}:${no}`;
  try {
    localStorage.setItem(KEY, remembered);
  } catch {}
  listeners.forEach((f) => f());
}

const BOX = { __html: kujiBox() };

export function OmikujiGame() {
  const no = useSyncExternalStore(subscribe, todaysNo, () => 0);
  const [shaking, setShaking] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const resultRef = useRef<HTMLElement>(null);
  const drawnNow = useRef(false);
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (no && drawnNow.current) resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [no]);

  function draw() {
    setShaking(true);
    drawnNow.current = true;
    timer.current = setTimeout(() => {
      save(OMIKUJI[randomInt(OMIKUJI.length)].no);
      setShaking(false);
      track({ event: "omikuji" });
    }, 1500);
  }

  const o = no ? OMIKUJI[no - 1] : null;
  const make = useCallback(() => omikujiFile(OMIKUJI[no - 1]), [no]);

  return (
    <main className="app">
      <header className="hero small">
        <Dots />
        <Nav here="/omikuji" />
        <h1>ひつじのおみくじ</h1>
        <p>大吉から大凶まで、20種類。1日1回、心をしずめて引いてください。</p>
      </header>

      {!o && (
        <section className="box form center">
          <svg className={`kuji${shaking ? " shaking" : ""}`} viewBox="0 30 360 380" role="img" aria-label="おみくじの筒を持ったひつじ" dangerouslySetInnerHTML={BOX} />
          <button className="btn big" onClick={draw} disabled={shaking}>{shaking ? "ふっています…" : "おみくじを引く"}</button>
          <p className="note">引いた番号はこの端末の中だけに残し、サーバーには送りません。</p>
        </section>
      )}

      <div aria-live="polite" className="result">
        {o && (
          <>
            <article className="slip" ref={resultRef}>
              <p className="slip-no">第{kanjiNo(o.no)}番</p>
              <h2 className="slip-rank">{o.rank}</h2>
              <div className="slip-top" style={{ background: `linear-gradient(${MOODS[o.rank].bg.join(",")})` }}>
                <svg viewBox="0 0 360 320" role="img" aria-label={`${o.rank}のひつじ`} dangerouslySetInnerHTML={{ __html: omikujiSheep(o.rank) }} />
              </div>
              <div className="slip-verse">
                <h3>{o.title}</h3>
                <p>{o.verse.map((v) => <span key={v}>{v}</span>)}</p>
              </div>
              <p>{o.text}</p>
              <dl className="slip-items">
                {ITEMS.map((k) => <div key={k}><dt>{k}</dt><dd>{o.items[k]}</dd></div>)}
              </dl>
              <p className="step"><b>今日の一歩</b>{o.step}</p>
            </article>
            <Share key={o.no} title="ひつじのおみくじ" text={omikujiShareText(o)} path="/omikuji" make={make} />
            <p className="note">今日のおみくじは引きおわりました。次は、日付が変わってから。</p>
          </>
        )}
      </div>

      <p className="disclaimer">占いは娯楽です。凶は「悪いことが起きる」ではなく、「今日はていねいに」の合図として読んでください。<br /><Link href="/about">占いの根拠</Link></p>
    </main>
  );
}
