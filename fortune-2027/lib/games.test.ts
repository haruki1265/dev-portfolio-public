import { describe, expect, it } from "vitest";
import { parseBirthDate } from "./astro";
import { breakLines } from "./canvas";
import { parseHit } from "./counter";
import { SEALS, kinOf, mayaOf } from "./maya";
import { ITEMS, OMIKUJI, RANKS, kanjiNo, omikujiShareText } from "./omikuji";
import { randomInt } from "./random";
import { MOODS, TAROT_ART_COUNT, omikujiSheep, tarotArt } from "./scenes";
import { TAROT, tarotShareText } from "./tarot";

const b = (s: string) => parseBirthDate(s, new Date(2030, 0, 1))!;

describe("マヤ暦", () => {
  it.each([
    ["1987-07-26", 34], // 方式の基準の日
    ["1974-09-05", 10], ["1990-01-01", 143], // 日本マヤ暦セラピスト協会の計算例
    ["2026-12-24", 120], // 同じサイトの「今日の KIN」
    ["2027-07-13", 61], // YOKAI.JP
  ])("%s は KIN %i", (d, k) => expect(kinOf(b(d))).toBe(k));
  it("2月29日は3月1日と同じ。ふつうの日は1日に1つ進む", () => {
    expect(kinOf(b("2004-02-29"))).toBe(kinOf(b("2004-03-01")));
    expect(kinOf(b("2004-03-01"))).toBe((kinOf(b("2004-02-28")) % 260) + 1);
    expect(kinOf(b("2005-01-01"))).toBe((kinOf(b("2004-12-31")) % 260) + 1);
  });
  it("KIN から紋章と音：120 は黄色い太陽・音3", () => {
    expect(mayaOf(b("2026-12-24"))).toMatchObject({ kin: 120, tone: 3, name: "黄色い太陽" });
    expect(SEALS).toHaveLength(20);
  });
});

describe("おみくじ", () => {
  it("20本。大吉から大凶まですべてあり、凶と大凶は合わせて4本", () => {
    expect(OMIKUJI).toHaveLength(20);
    expect(new Set(OMIKUJI.map((o) => o.rank))).toEqual(new Set(RANKS));
    expect(OMIKUJI.filter((o) => o.rank.includes("凶"))).toHaveLength(4);
  });
  it("題・句・文・一歩は、どれも重ならず、項目がそろっている", () => {
    for (const pick of [(i: number) => OMIKUJI[i].title, (i: number) => OMIKUJI[i].verse.join(), (i: number) => OMIKUJI[i].text, (i: number) => OMIKUJI[i].step])
      expect(new Set(OMIKUJI.map((_, i) => pick(i))).size).toBe(20);
    for (const o of OMIKUJI) for (const k of ITEMS) expect(o.items[k]).toBeTruthy();
  });
  it("漢数字", () => expect([1, 10, 11, 20].map(kanjiNo)).toEqual(["一", "十", "十一", "二十"]));
  it("運勢ごとの絵が作れる", () => {
    const all = RANKS.map(omikujiSheep);
    expect(new Set(all).size).toBe(RANKS.length);
    expect(all.join("")).not.toMatch(/NaN|undefined|Infinity/);
    expect(Object.keys(MOODS)).toHaveLength(RANKS.length);
  });
});

describe("タロット", () => {
  it("22枚。名前・番号・絵がそろい、正と逆で文が違う", () => {
    expect(TAROT).toHaveLength(22);
    expect(TAROT_ART_COUNT).toBe(22);
    expect(new Set(TAROT.map((t) => t.name)).size).toBe(22);
    expect([TAROT[8].name, TAROT[11].name]).toEqual(["力", "正義"]);
    for (const t of TAROT) {
      expect(t.roman).toBeTruthy();
      for (const k of ["text", "love", "work"] as const) expect(t.up[k]).not.toBe(t.down[k]);
      expect(tarotArt(t.no)).not.toMatch(/NaN|undefined|Infinity/);
    }
  });
});

describe("引く・シェア・計測", () => {
  it("くじは 0〜n-1 を均等に選び、かたよる値は引き直す", () => {
    const count = Array(20).fill(0);
    for (let i = 0; i < 40000; i++) count[randomInt(20)]++;
    expect(Math.min(...count)).toBeGreaterThan(1700);
    expect(Math.max(...count)).toBeLessThan(2300);
    const values = [2 ** 32 - 1, 7];
    expect(randomInt(20, () => values.shift()!)).toBe(7);
  });
  it("シェアの文に、運勢とカードの名前が入る", () => {
    expect(omikujiShareText(OMIKUJI[19])).toContain("大凶・大あらし");
    expect(tarotShareText({ no: 19, reversed: true })).toContain("「太陽」（逆位置）");
  });
  it("おみくじとタロットも、回数だけ数える", () => {
    expect(parseHit({ event: "omikuji", no: 20 })).toEqual({ event: "omikuji" });
    expect(parseHit({ event: "tarot" })).toEqual({ event: "tarot" });
  });
  it("画像の文は、行の頭に「。」を置かない", () => {
    expect(breakLines("あいう。えお", (l) => l.length <= 3)).toEqual(["あいう。", "えお"]);
  });
});
