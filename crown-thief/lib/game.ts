// 勝ち負けのルールと、1台を渡し合う順番。画面からは切り離してある（乱数も時計も使わない）。

export type Side = "king" | "slave";
export type Card = Side | "town";
/** handoff＝相手に渡す / pick＝札を選ぶ / table＝2枚とも伏せた / open＝2枚ともめくった */
export type Step = "handoff" | "pick" | "table" | "open";

export type Game = {
  round: number;
  step: Step;
  /** いまスマホを持つ側 */
  turn: Side;
  picks: Partial<Record<Side, Card>>;
  /** もうめくった札 */
  flipped: Side[];
};

export const LAST_ROUND = 5;

/** 王様は町人に、町人は奴隷に、奴隷は王様に勝つ。町人どうしは引き分け（null） */
export function judge(kingSide: Card, slaveSide: Card): Side | null {
  if (kingSide === "king") return slaveSide === "slave" ? "slave" : "king";
  return slaveSide === "slave" ? "king" : null;
}

/** 引き分けは町人どうしのときだけなので、残りの手札は回の数だけで決まる */
export function handOf(side: Side, round: number): Card[] {
  return [side, ...Array<Card>(LAST_ROUND - round).fill("town")];
}

const other = (side: Side): Side => (side === "king" ? "slave" : "king");

/** 先に選ぶ側は、1回ごとに入れ替える */
const firstOf = (round: number): Side => (round % 2 === 1 ? "king" : "slave");

export function newGame(): Game {
  return { round: 1, step: "handoff", turn: firstOf(1), picks: {}, flipped: [] };
}

// 場面に合わない操作は、元の状態をそのまま返す（ボタンの連打で場面が飛ばないように）

export function ready(g: Game): Game {
  return g.step === "handoff" ? { ...g, step: "pick" } : g;
}

export function place(g: Game, card: Card): Game {
  if (g.step !== "pick" || !handOf(g.turn, g.round).includes(card)) return g;
  const picks = { ...g.picks, [g.turn]: card };
  const rival = other(g.turn);
  return picks[rival] ? { ...g, picks, step: "table" } : { ...g, picks, step: "handoff", turn: rival };
}

/** 自分の札を1枚めくる。どちらが先でもよく、2枚そろったら勝ち負けが決まる */
export function flip(g: Game, side: Side): Game {
  if (g.step !== "table" || g.flipped.includes(side)) return g;
  const flipped = [...g.flipped, side];
  return { ...g, flipped, step: flipped.length === 2 ? "open" : "table" };
}

/** 2枚ともめくったあとの勝者。めくる前と引き分けは null */
export function winnerOf(g: Game): Side | null {
  if (g.step !== "open" || !g.picks.king || !g.picks.slave) return null;
  return judge(g.picks.king, g.picks.slave);
}

export function next(g: Game): Game {
  if (g.step !== "open" || winnerOf(g)) return g;
  const round = g.round + 1;
  const turn = firstOf(round);
  // 最後は1枚ずつしかなく、選ぶものがないので、そのまま場に出す
  if (round === LAST_ROUND) return { round, turn, step: "table", picks: { king: "king", slave: "slave" }, flipped: [] };
  return { round, turn, step: "handoff", picks: {}, flipped: [] };
}
