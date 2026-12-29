import { SETS_TO_WIN, type Match, type Player } from "@/lib/match";

export const PLAYER_NAME: Record<Player, string> = { a: "Aさん", b: "Bさん" };

/** 取ったセットを、数字と3つの印で見せる */
export function Score({ match }: { match: Match }) {
  return (
    <div className="score" role="img"
      aria-label={`取ったセット：Aさん ${match.sets.a}、Bさん ${match.sets.b}`}>
      {(["a", "b"] as const).map((p) => (
        <div className="score-side" key={p}>
          <span>{PLAYER_NAME[p]}</span>
          <b>{match.sets[p]}</b>
          <span className="pips">
            {Array.from({ length: SETS_TO_WIN }, (_, i) => <i key={i} className={i < match.sets[p] ? "on" : ""} />)}
          </span>
        </div>
      ))}
    </div>
  );
}
