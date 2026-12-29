"use client";

import { useState } from "react";
import { LAST_ROUND, next, place, ready, winnerOf, type Game, type Side } from "@/lib/game";
import { flipCard, gameWinner, isOver, matchWinner, newMatch, nextSet, playerOf, type Match } from "@/lib/match";
import { CardFace, CardIcon } from "./CardFace";
import { MainButton } from "./MainButton";
import { PickCard } from "./PickCard";
import { QuitButton } from "./QuitButton";
import { PLAYER_NAME, Score } from "./Score";
import { Title } from "./Title";

const SIDE_NAME: Record<Side, string> = { king: "王様側", slave: "奴隷側" };

export default function GameApp() {
  const [match, setMatch] = useState<Match | null>(null);
  // ゲームの結果の画面を見せているか
  const [ended, setEnded] = useState(false);

  function start(games: number) {
    setEnded(false);
    setMatch(newMatch(games));
  }
  function quit() {
    setEnded(false);
    setMatch(null);
  }
  function goNext() {
    setEnded(false);
    setMatch((m) => m && nextSet(m));
  }

  if (!match) return <Title onStart={start} />;

  const game = match.round;
  const winner = winnerOf(game);
  const nameOf = (side: Side) => PLAYER_NAME[playerOf(match, side)];

  if (ended) {
    return <GameEnd key={`end-${match.game}`} match={match} onNext={goNext} onAgain={() => start(match.games)} onQuit={quit} />;
  }

  const setRound = (change: (g: Game) => Game) => setMatch((m) => m && { ...m, round: change(m.round) });
  const label = `${match.games > 1 ? `第${match.game}ゲーム・` : ""}${match.set}セット目・${game.round === LAST_ROUND ? "最後の1枚" : `${game.round}枚目`}`;
  // 場面が変わるたびに key を変えて、画面とボタンの状態を作り直す
  const scene = `${match.game}-${match.set}-${game.round}-${game.step}-${game.turn}`;

  if (game.step === "handoff") {
    const first = !game.picks.king && !game.picks.slave;
    return (
      <main className="screen" data-side={game.turn} key={scene}>
        <p className="label">{label}</p>
        <Score match={match} />
        <div className="center">
          <span className="big-icon"><CardIcon card={game.turn} /></span>
          <h1>{nameOf(game.turn)}に<br />スマホを渡す</h1>
          <p className="muted">
            {first ? `${nameOf(game.turn)}は${SIDE_NAME[game.turn]}です。ほかの人は、画面を見ないでください。` : "相手はもう札を伏せました。"}
          </p>
        </div>
        <MainButton onClick={() => setRound(ready)}>{nameOf(game.turn)}です。手札を見る</MainButton>
      </main>
    );
  }

  if (game.step === "pick") {
    return (
      <PickCard key={scene} side={game.turn} round={game.round}
        label={`${label}・${nameOf(game.turn)}（${SIDE_NAME[game.turn]}）`}
        onPlace={(card) => setRound((g) => place(g, card))} />
    );
  }

  const isOpen = game.step === "open";
  const turnOver = (side: Side) => setMatch((m) => m && flipCard(m, side));
  return (
    // めくる動きを見せるため、table と open は同じ key のままにする
    <main className="screen" key={`${match.game}-${match.set}-${game.round}-table`}>
      <p className="label">{label}</p>
      <div className="center">
        <div className="table">
          {(["king", "slave"] as const).map((side) => {
            const shown = game.flipped.includes(side);
            return (
              <div className={`slot${winner === side ? " win" : ""}`} key={side}>
                <p className="slot-name">{nameOf(side)}・{SIDE_NAME[side]}</p>
                {/* 2人が同時に触ると click は届かないことがあるので、指がふれた時点でめくる。click はキーボード用 */}
                <button type="button" className={`flip${shown ? " opened" : ""}`} disabled={shown}
                  aria-label={shown ? undefined : `${SIDE_NAME[side]}の札をめくる`}
                  onPointerDown={() => turnOver(side)} onClick={() => turnOver(side)}>
                  <span className="back" aria-hidden="true"><span>タップ</span></span>
                  {shown && <CardFace card={game.picks[side]!} />}
                </button>
              </div>
            );
          })}
        </div>
        <div className="result" role="status">
          {isOpen ? (
            <div className="late">
              <h1>{winner ? `${nameOf(winner)}の勝ち` : "引き分け"}{winner === "slave" && <><br />大逆転！</>}</h1>
              <p className="muted">{reason(game)}</p>
              {winner && <Score match={match} />}
            </div>
          ) : (
            <>
              <h1>{game.flipped.length ? "もう1枚もタップ" : <>せーので、<br />自分の札をタップ</>}</h1>
              <p className="muted">
                {game.round === LAST_ROUND ? "手札は残り1枚ずつ。スマホを真ん中に置きます。" : "スマホを真ん中に置きます。"}
              </p>
            </>
          )}
        </div>
      </div>
      {/* めくった瞬間に札の位置がずれないように、ボタンの場所を先に空けておく */}
      {!isOpen && <><div className="btn-space" /><div className="quiet-space" /></>}
      {isOpen && !winner && <MainButton wait={1500} onClick={() => setRound(next)}>次の札へ</MainButton>}
      {isOpen && winner && (gameWinner(match)
        ? <MainButton wait={1500} onClick={() => setEnded(true)}>ゲームの結果へ</MainButton>
        : <MainButton wait={1500} onClick={goNext}>役をかえて、次のセットへ</MainButton>)}
      {isOpen && <QuitButton onQuit={quit} />}
    </main>
  );
}

function reason(game: Game): string {
  const { king, slave } = game.picks;
  if (king === "king" && slave === "slave") return "奴隷は、王様に勝ちます。";
  if (king === "king") return "王様は、町人に勝ちます。";
  if (slave === "slave") return "町人は、奴隷に勝ちます。";
  return "町人どうしです。使った町人は手札から減ります。";
}

function GameEnd({ match, onNext, onAgain, onQuit }: {
  match: Match;
  onNext: () => void;
  onAgain: () => void;
  onQuit: () => void;
}) {
  const over = isOver(match);
  const champion = over ? matchWinner(match) : gameWinner(match);
  return (
    <main className="screen">
      <p className="label">{over ? "結果" : `第${match.game}ゲームの結果`}</p>
      <div className="center">
        <div className="box key-box">
          <h1>{champion ? <>{PLAYER_NAME[champion]}の<br />{over ? "優勝！" : "勝ち"}</> : <>同じ数で、<br />引き分け</>}</h1>
        </div>
        {match.games > 1
          ? <p className="tally">ゲーム　Aさん <b>{match.wins.a}</b> − <b>{match.wins.b}</b> Bさん</p>
          : <Score match={match} />}
        <p className="muted">水を飲んで、ひと休みしましょう。</p>
      </div>
      {over
        ? <MainButton onClick={onAgain}>もう一度遊ぶ</MainButton>
        : <MainButton onClick={onNext}>第{match.game + 1}ゲームへ</MainButton>}
      {over && <button type="button" className="btn" onClick={onQuit}>最初の画面へ</button>}
    </main>
  );
}
