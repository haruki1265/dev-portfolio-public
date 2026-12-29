"use client";

import { useState } from "react";
import { GAME_CHOICES } from "@/lib/match";
import { CARD_NAME, CardIcon } from "./CardFace";

const WINS = [["king", "town"], ["town", "slave"], ["slave", "king"]] as const;

export function Title({ onStart }: { onStart: (games: number) => void }) {
  const [games, setGames] = useState<number>(1);
  return (
    <main className="screen">
      <header>
        <h1 className="title">王様と奴隷</h1>
        <p className="lead">スマホ1台、2人の読み合い。</p>
      </header>
      <ul className="wins" aria-label="札の強さ">
        {WINS.map(([a, b]) => (
          <li key={a} className={a === "slave" ? "key" : ""}>
            <span className="who"><CardIcon card={a} />{CARD_NAME[a]}</span>
            <span className="beats">が勝つ</span>
            <span className="who"><CardIcon card={b} />{CARD_NAME[b]}</span>
          </li>
        ))}
      </ul>
      <section className="pair" aria-label="役">
        <p className="box"><b>王様側</b>王様1枚と町人4枚。勝ちやすい。</p>
        <p className="box"><b>奴隷側</b>奴隷1枚と町人4枚。勝てば大逆転。</p>
      </section>
      <div className="foot">
        <div className="games" role="group" aria-label="ゲーム数">
          <p><b>ゲーム数</b>3セット先取で1ゲーム</p>
          {GAME_CHOICES.map((n) => (
            <button type="button" key={n} aria-pressed={games === n} onClick={() => setGames(n)}>{n}</button>
          ))}
        </div>
        <button type="button" className="btn primary" onClick={() => onStart(games)}>スタート</button>
        <p className="note">20歳以上の席向け。お酒なしでも遊べます。一気飲みや、無理にすすめるのはなしで。</p>
      </div>
    </main>
  );
}
