// セットとゲームの点数。1セット＝勝負が1回つくまで。3セット先に取った人が、1ゲームの勝ち。

import { flip, newGame, winnerOf, type Game, type Side } from "./game";

/** 役はセットごとに入れかわるので、点は人に付ける */
export type Player = "a" | "b";

export const SETS_TO_WIN = 3;
export const GAME_CHOICES = [1, 2, 3] as const;

export type Match = {
  /** 遊ぶゲームの数 */
  games: number;
  /** いま何ゲーム目・何セット目か（1から） */
  game: number;
  set: number;
  /** このゲームで取ったセット */
  sets: Record<Player, number>;
  /** 勝ったゲーム */
  wins: Record<Player, number>;
  round: Game;
};

export function newMatch(games: number): Match {
  return { games, game: 1, set: 1, sets: { a: 0, b: 0 }, wins: { a: 0, b: 0 }, round: newGame() };
}

/** その側をやっている人。1ゲーム目はAさんが先に王様側で、セットごと・ゲームごとに入れかわる */
export function playerOf(m: Match, side: Side): Player {
  const king: Player = (m.game + m.set) % 2 === 0 ? "a" : "b";
  if (side === "king") return king;
  return king === "a" ? "b" : "a";
}

/** 札をめくる。これで勝負がついたら、点も同時に入れる */
export function flipCard(m: Match, side: Side): Match {
  const round = flip(m.round, side);
  if (round === m.round) return m;
  const winner = winnerOf(round);
  if (!winner) return { ...m, round };
  const p = playerOf(m, winner);
  const sets = { ...m.sets, [p]: m.sets[p] + 1 };
  const wins = sets[p] === SETS_TO_WIN ? { ...m.wins, [p]: m.wins[p] + 1 } : m.wins;
  return { ...m, round, sets, wins };
}

export function gameWinner(m: Match): Player | null {
  if (m.sets.a === SETS_TO_WIN) return "a";
  return m.sets.b === SETS_TO_WIN ? "b" : null;
}

export function isOver(m: Match): boolean {
  return m.game === m.games && gameWinner(m) !== null;
}

/** 勝ったゲームの多い人。同じ数なら null */
export function matchWinner(m: Match): Player | null {
  if (m.wins.a === m.wins.b) return null;
  return m.wins.a > m.wins.b ? "a" : "b";
}

export function nextSet(m: Match): Match {
  if (!winnerOf(m.round) || isOver(m)) return m;
  if (gameWinner(m)) return { ...m, game: m.game + 1, set: 1, sets: { a: 0, b: 0 }, round: newGame() };
  return { ...m, set: m.set + 1, round: newGame() };
}
