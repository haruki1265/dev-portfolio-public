import { describe, expect, it } from "vitest";
import { place, ready, type Side } from "./game";
import { flipCard, gameWinner, isOver, matchWinner, newMatch, nextSet, playerOf, type Match, type Player } from "./match";

/** 1セットを、指定した側の勝ちで終わらせる */
function playSet(m: Match, winner: Side): Match {
  const round = place(ready(place(ready(m.round), "king")), winner === "king" ? "town" : "slave");
  return flipCard(flipCard({ ...m, round }, "king"), "slave");
}
/** 1セットを、指定した人の勝ちで終わらせる */
const winSet = (m: Match, p: Player) => playSet(m, playerOf(m, "king") === p ? "king" : "slave");
function winGame(m: Match, p: Player): Match {
  while (!gameWinner(m)) {
    m = winSet(m, p);
    if (!gameWinner(m)) m = nextSet(m);
  }
  return m;
}

describe("セットとゲーム", () => {
  it("勝った側をやっていた人に、1セット入る", () => {
    expect(playSet(newMatch(1), "king").sets).toEqual({ a: 1, b: 0 });
    expect(playSet(newMatch(1), "slave").sets).toEqual({ a: 0, b: 1 });
  });
  it("2枚そろってめくるまで、点は入らない", () => {
    const m = newMatch(1);
    const round = place(ready(place(ready(m.round), "king")), "slave");
    expect(flipCard({ ...m, round }, "king").sets).toEqual({ a: 0, b: 0 });
  });
  it("決着のあとにもう一度タップしても、点は増えない", () => {
    const m = playSet(newMatch(1), "king");
    expect(flipCard(m, "king").sets).toEqual({ a: 1, b: 0 });
  });
  it("引き分けでは点が入らない", () => {
    const m = newMatch(1);
    const round = place(ready(place(ready(m.round), "town")), "town");
    expect(flipCard(flipCard({ ...m, round }, "king"), "slave").sets).toEqual({ a: 0, b: 0 });
  });
  it("役はセットごとに入れかわる", () => {
    let m = newMatch(1);
    expect(playerOf(m, "king")).toBe("a");
    m = nextSet(playSet(m, "king"));
    expect(m).toMatchObject({ set: 2, round: { round: 1, step: "handoff" } });
    expect(playerOf(m, "king")).toBe("b");
    expect(playerOf(m, "slave")).toBe("a");
  });
  it("勝負がつく前は、次のセットに進まない", () => {
    const m = newMatch(1);
    expect(nextSet(m)).toBe(m);
  });
  it("3セット先に取った人が、そのゲームに勝つ", () => {
    let m = nextSet(winSet(newMatch(1), "a"));
    m = winSet(m, "a");
    expect(gameWinner(m)).toBeNull();
    m = winSet(nextSet(m), "a");
    expect(gameWinner(m)).toBe("a");
    expect(m).toMatchObject({ set: 3, sets: { a: 3, b: 0 }, wins: { a: 1, b: 0 } });
  });
  it("2対2なら、5セット目で決まる", () => {
    let m = newMatch(1);
    for (const p of ["a", "b", "a", "b"] as const) m = nextSet(winSet(m, p));
    expect(m).toMatchObject({ set: 5, sets: { a: 2, b: 2 } });
    expect(gameWinner(winSet(m, "b"))).toBe("b");
  });
});

describe("選んだ数のゲーム", () => {
  it("次のゲームではセットが0に戻り、先に王様側をやる人が入れかわる", () => {
    const m = nextSet(winGame(newMatch(2), "a"));
    expect(m).toMatchObject({ game: 2, set: 1, sets: { a: 0, b: 0 }, wins: { a: 1, b: 0 } });
    expect(playerOf(m, "king")).toBe("b");
  });
  it("選んだ数を遊び終えたら終わり、勝ったゲームの多い人が優勝", () => {
    let m = winGame(newMatch(3), "a");
    expect(isOver(m)).toBe(false);
    m = winGame(nextSet(m), "b");
    m = winGame(nextSet(m), "b");
    expect(isOver(m)).toBe(true);
    expect(matchWinner(m)).toBe("b");
    expect(nextSet(m)).toBe(m);
  });
  it("2ゲームで1勝ずつなら、優勝者はいない", () => {
    const m = winGame(nextSet(winGame(newMatch(2), "a")), "b");
    expect(isOver(m)).toBe(true);
    expect(matchWinner(m)).toBeNull();
  });
});
