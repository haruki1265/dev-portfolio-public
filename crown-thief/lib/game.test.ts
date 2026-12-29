import { describe, expect, it } from "vitest";
import { flip, handOf, judge, newGame, next, place, ready, winnerOf, type Game } from "./game";

/** 1回分（2人が伏せて、めくる）を進める */
function playRound(g: Game, kingCard: "king" | "town", slaveCard: "slave" | "town"): Game {
  for (let i = 0; i < 2; i += 1) {
    g = ready(g);
    g = place(g, g.turn === "king" ? kingCard : slaveCard);
  }
  return flipBoth(g);
}
const flipBoth = (g: Game) => flip(flip(g, "king"), "slave");

describe("札の強さ", () => {
  it("王様は町人に勝つ", () => expect(judge("king", "town")).toBe("king"));
  it("町人は奴隷に勝つ", () => expect(judge("town", "slave")).toBe("king"));
  it("奴隷は王様に勝つ", () => expect(judge("king", "slave")).toBe("slave"));
  it("町人どうしは引き分け", () => expect(judge("town", "town")).toBeNull());
});

describe("手札", () => {
  it("最初は、役の札1枚と町人4枚", () => {
    expect(handOf("king", 1)).toEqual(["king", "town", "town", "town", "town"]);
    expect(handOf("slave", 1)).toEqual(["slave", "town", "town", "town", "town"]);
  });
  it("引き分けるたびに町人が1枚減る", () => {
    expect(handOf("king", 3)).toEqual(["king", "town", "town"]);
    expect(handOf("slave", 5)).toEqual(["slave"]);
  });
});

describe("進み方", () => {
  it("手札は、本人が「見る」を押すまで開かない", () => {
    const g = newGame();
    expect(g).toMatchObject({ step: "handoff", turn: "king", round: 1 });
    expect(ready(g).step).toBe("pick");
  });
  it("1人目が伏せたら、相手に渡す画面になる", () => {
    const g = place(ready(newGame()), "town");
    expect(g).toMatchObject({ step: "handoff", turn: "slave" });
  });
  it("2人とも伏せたら、めくる前の画面になる", () => {
    const g = place(ready(place(ready(newGame()), "town")), "slave");
    expect(g.step).toBe("table");
    expect(winnerOf(g)).toBeNull(); // めくる前に勝ち負けを出さない
  });
  it("札は1枚ずつめくれて、2枚ともめくるまで勝ち負けは出ない", () => {
    const table = place(ready(place(ready(newGame()), "king")), "slave");
    for (const [a, b] of [["king", "slave"], ["slave", "king"]] as const) {
      const half = flip(table, a);
      expect(half).toMatchObject({ step: "table", flipped: [a] });
      expect(winnerOf(half)).toBeNull();
      expect(next(half)).toBe(half);
      expect(flip(half, a)).toBe(half); // 同じ札をもう一度タップしても変わらない
      const done = flip(half, b);
      expect(done.step).toBe("open");
      expect(winnerOf(done)).toBe("slave");
    }
  });
  it("引き分けなら次の札へ進み、先に選ぶ人が入れ替わる", () => {
    const g = next(playRound(newGame(), "town", "town"));
    expect(g).toMatchObject({ round: 2, step: "handoff", turn: "slave", picks: {}, flipped: [] });
    expect(next(playRound(g, "town", "town"))).toMatchObject({ round: 3, turn: "king" });
  });
  it("勝負がついたら、もう先へ進まない", () => {
    const g = playRound(newGame(), "king", "town");
    expect(winnerOf(g)).toBe("king");
    expect(next(g)).toBe(g);
  });
  it("4回引き分けたら、最後の1枚どうしになり、奴隷が勝つ", () => {
    let g = newGame();
    for (let i = 0; i < 4; i += 1) g = next(playRound(g, "town", "town"));
    expect(g).toMatchObject({ round: 5, step: "table", picks: { king: "king", slave: "slave" } });
    expect(winnerOf(flipBoth(g))).toBe("slave");
  });
  it("場面に合わない操作（連打など）は無視する", () => {
    const g = newGame();
    expect(place(g, "king")).toBe(g);
    expect(flip(g, "king")).toBe(g);
    expect(next(g)).toBe(g);
    const picking = ready(g);
    expect(ready(picking)).toBe(picking);
    expect(place(picking, "slave")).toBe(picking); // 手札にない札
  });
});

describe("勝ちやすさ", () => {
  it("役の札を出す回の組み合わせ25通りのうち、奴隷側が勝つのは5通り", () => {
    let slaveWins = 0;
    for (let k = 1; k <= 5; k += 1) {
      for (let t = 1; t <= 5; t += 1) {
        let g = newGame();
        while (!winnerOf(g)) {
          g = g.step === "table"
            ? flipBoth(g)
            : playRound(g, g.round === k ? "king" : "town", g.round === t ? "slave" : "town");
          g = next(g);
        }
        if (winnerOf(g) === "slave") slaveWins += 1;
      }
    }
    expect(slaveWins).toBe(5);
  });
});
