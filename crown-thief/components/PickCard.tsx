"use client";

import { useState } from "react";
import { handOf, type Card, type Side } from "@/lib/game";
import { CARD_NAME, CardFace } from "./CardFace";
import { MainButton } from "./MainButton";

export function PickCard({ side, round, label, onPlace }: {
  side: Side;
  round: number;
  label: string;
  onPlace: (card: Card) => void;
}) {
  const [chosen, setChosen] = useState<number | null>(null);
  const hand = handOf(side, round);
  return (
    <main className="screen" data-side={side}>
      <p className="label">{label}</p>
      <h1>出す札を選ぶ</h1>
      <div className="center">
        <div className="hand">
          {hand.map((card, i) => (
            <button type="button" key={i} className="hand-card" aria-pressed={chosen === i} onClick={() => setChosen(i)}>
              <CardFace card={card} />
            </button>
          ))}
        </div>
      </div>
      <MainButton disabled={chosen === null} onClick={() => chosen !== null && onPlace(hand[chosen])}>
        {chosen === null ? "札をタップ" : `${CARD_NAME[hand[chosen]]}を伏せる`}
      </MainButton>
    </main>
  );
}
