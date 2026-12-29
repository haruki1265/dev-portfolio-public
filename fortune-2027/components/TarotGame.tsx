"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Nav } from "@/components/Nav";
import { Share } from "@/components/Share";
import { Dots } from "@/components/Sky";
import { randomInt } from "@/lib/random";
import { tarotArt, tarotBack } from "@/lib/scenes";
import { type Drawn, TAROT, sideName, sideOf, tarotShareText } from "@/lib/tarot";
import { tarotFile } from "@/lib/tarot-image";
import { track } from "@/lib/track";

const BACK = { __html: tarotBack() };
const HAND = 7;

export function TarotGame() {
  const [drawn, setDrawn] = useState<Drawn | null>(null);
  const [run, setRun] = useState(0);
  const resultRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (drawn) resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [drawn]);

  function pick() {
    // どの1枚を選んでも、22枚 × 上下の44通りから同じ確率で決まる
    setDrawn({ no: randomInt(TAROT.length), reversed: randomInt(2) === 1 });
    setRun((n) => n + 1);
    track({ event: "tarot" });
  }

  const make = useCallback(() => tarotFile(drawn!), [drawn]);
  const card = drawn && TAROT[drawn.no];
  const side = drawn && sideOf(drawn);

  return (
    <main className="app">
      <header className="hero small">
        <Dots />
        <Nav here="/tarot" />
        <h1>ひつじのタロット</h1>
        <p>知りたいことを一つ思いうかべて、気になるカードを1枚選んでください。</p>
      </header>

      {!drawn && (
        <section className="box form center">
          <div className="hand">
            {Array.from({ length: HAND }, (_, i) => (
              <button key={i} onClick={pick} aria-label={`左から${i + 1}枚目のカードを引く`} style={{ "--i": i - (HAND - 1) / 2 } as React.CSSProperties}>
                <svg viewBox="0 0 360 560" aria-hidden="true" dangerouslySetInnerHTML={BACK} />
              </button>
            ))}
          </div>
          <p className="note">大アルカナ22枚の1枚引きです。思いうかべたことを入力する所はありません。</p>
        </section>
      )}

      <div aria-live="polite" className="result" ref={resultRef}>
        {drawn && card && side && (
          <>
            <article className="slip tarot" key={run}>
              <div className="flip">
                <svg className="flip-back" viewBox="0 0 360 560" aria-hidden="true" dangerouslySetInnerHTML={BACK} />
                <div className="flip-front">
                  <svg className={drawn.reversed ? "reversed" : undefined} viewBox="0 0 360 560" role="img" aria-label={`${card.name}のカード（${sideName(drawn)}）`} dangerouslySetInnerHTML={{ __html: tarotArt(drawn.no) }} />
                </div>
              </div>
              <h2 className="tarot-name"><small>{card.roman}</small>{card.name}</h2>
              <p className="tarot-keys"><b>{sideName(drawn)}</b>{side.keys.join("・")}</p>
              <p>{side.text}</p>
              <dl className="slip-items wide">
                <div><dt>恋愛</dt><dd>{side.love}</dd></div>
                <div><dt>仕事・勉強</dt><dd>{side.work}</dd></div>
              </dl>
              <p className="step"><b>今日の一歩</b>{card.step}</p>
              {drawn.reversed && <p className="note">逆位置は、悪い意味ではありません。力が弱まっている、行きすぎている、少し遅れている、という読み方をします。</p>}
            </article>
            <Share key={`s${run}`} title="ひつじのタロット" text={tarotShareText(drawn)} path="/tarot" make={make} />
            <div className="btns"><button className="btn sub" onClick={() => setDrawn(null)}>別のことを占う</button></div>
          </>
        )}
      </div>

      <p className="disclaimer">占いは娯楽です。同じ質問は、1日1回までがおすすめです。<br /><Link href="/about">占いの根拠</Link></p>
    </main>
  );
}
