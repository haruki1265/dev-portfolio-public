import { describe, expect, it } from "vitest";
import {
  type Eto, type Kan, centerStarOfYear, dayKan, dayPillar, etoOf, honmeiStarNumber, lifePathNumber, jupiterHouses, luckyDirections, palaceInYear, parseBirthDate,
  personalMonthNumber, personalYearNumber, risshunDay, zodiacOf, ETO, KAN, PALACES, ZODIAC,
} from "./astro";
import { CONSTELLATIONS, drawConstellation } from "./constellations";
import { buildFortune, cleanNickname, rankScore, shareText } from "./fortune";
import { POSES, SKIES, sheepScene } from "./sheep";
import { keysFor, parseHit } from "./counter";
import { jstDate } from "./date";
import { METHODS } from "./sources";
import { DAY_KAN, ETO_2027, JUPITER_HOUSE, LIFE_PATH, PALACE_2027, PERSONAL_YEAR, ZODIAC_LOVE } from "./texts";

const b = (s: string) => parseBirthDate(s, new Date(2026, 11, 20))!;

describe("生年月日の読み取り", () => {
  it("正しい日付を読む", () => expect(b("2004-06-15")).toEqual({ year: 2004, month: 6, day: 15 }));
  it("ありえない日付・未来・形の違うものは null", () => {
    const today = new Date(2026, 11, 20);
    expect(parseBirthDate("2003-02-29", today)).toBeNull();
    expect(parseBirthDate("2027-01-01", today)).toBeNull();
    expect(parseBirthDate("2004/06/15", today)).toBeNull();
    expect(parseBirthDate("1899-12-31", today)).toBeNull();
  });
  it("うるう年の2月29日は読める", () => expect(b("2004-02-29")).not.toBeNull());
});

describe("星座", () => {
  it.each([
    ["2000-03-21", "おひつじ座"], ["2000-04-19", "おひつじ座"], ["2000-04-20", "おうし座"],
    ["2000-06-15", "ふたご座"], ["2000-12-21", "いて座"], ["2000-12-22", "やぎ座"],
    ["2000-01-01", "やぎ座"], ["2000-01-19", "やぎ座"], ["2000-01-20", "みずがめ座"],
    ["2000-02-19", "うお座"], ["2000-03-20", "うお座"],
  ])("%s は %s", (d, z) => expect(zodiacOf(b(d))).toBe(z));
});

describe("数秘術", () => {
  it("運命数：1990-07-15 → 1+9+9+0+7+1+5=32 → 5", () => expect(lifePathNumber(b("1990-07-15"))).toBe(5));
  it("運命数：11・22・33 は足さずに残す", () => {
    expect(lifePathNumber(b("2000-01-08"))).toBe(11); // 2+1+8=11
    expect(lifePathNumber(b("1990-02-01"))).toBe(22); // 1+9+9+2+1=22
    expect(lifePathNumber(b("1979-06-01"))).toBe(33); // 1+9+7+9+6+1=33
    expect(lifePathNumber(b("2001-09-17"))).toBe(2); // 2+1+9+1+7=20 → 2
  });
  it("2027年の個人年数：6/15 → 6+1+5+2+0+2+7=23 → 5", () => expect(personalYearNumber(b("2004-06-15"))).toBe(5));
  it("個人年数は 1〜9 だけ", () => {
    for (let m = 1; m <= 12; m++) for (let d = 1; d <= 28; d++) {
      const n = personalYearNumber({ year: 2000, month: m, day: d });
      expect(n).toBeGreaterThanOrEqual(1);
      expect(n).toBeLessThanOrEqual(9);
    }
  });
});

describe("九星気学", () => {
  it("年の中宮：2026 は一白、2027 は九紫", () => {
    expect(centerStarOfYear(2026)).toBe(1);
    expect(centerStarOfYear(2027)).toBe(9);
  });
  it.each([
    ["1990-07-15", 1], ["2000-06-15", 9], ["2004-06-15", 5], ["2005-06-15", 4],
  ])("%s の本命星は %i", (d, n) => expect(honmeiStarNumber(b(d))).toBe(n));
  it("立春が2月3日・5日の年も、正しく区切る", () => {
    expect([1984, 2004, 2021, 2025, 2027].map(risshunDay)).toEqual([5, 4, 3, 3, 4]);
    expect(honmeiStarNumber(b("1984-02-04"))).toBe(8); // 1983年の星（八白）
    expect(honmeiStarNumber(b("1984-02-05"))).toBe(7); // 1984年の星（七赤）
    expect(honmeiStarNumber(b("2021-02-03"))).toBe(6);
  });
  // 読み比べたサイト（VEIL と fukucalendar）の表と、計算の結果が合うか
  it.each([
    [1, "西南 東"], [2, "西南 東南"], [3, "西北"], [4, "西北"], [5, "西 西南 東 東南"],
    [6, "西北 西 東 東南"], [7, "西北 西南 東南"], [8, "西 西南 東"], [9, "西 東南"],
  ])("%i番の星の吉方位は %s", (n, d) => expect(luckyDirections(n)).toEqual(d.split(" ")));
  it("立春（2/4）より前の生まれは前の年の星", () => {
    expect(honmeiStarNumber(b("2004-02-03"))).toBe(6); // 2003年の星（六白）
    expect(honmeiStarNumber(b("2004-02-04"))).toBe(5); // 2004年の星（五黄）
  });
  it("2027年の盤：九紫は中宮、五黄は北、七赤は東", () => {
    expect(palaceInYear(9)).toBe("中宮");
    expect(palaceInYear(5)).toBe("北");
    expect(palaceInYear(7)).toBe("東");
  });
  it("2026年の盤：五黄は南（知られている盤と合うか）", () => expect(palaceInYear(5, 2026)).toBe("南"));
});

describe("月ごとの運勢", () => {
  // fukucalendar の「開運月」「注意月」（2〜12月）と、計算の結果が合うか
  it.each([
    ["1999-06-15", "一白水星", [5, 10], [2, 6, 11]], ["1998-06-15", "二黒土星", [4, 9], [5, 10]],
    ["1997-06-15", "三碧木星", [3, 8, 12], [4, 9]], ["2005-06-15", "四緑木星", [2, 7, 11], [3, 8, 12]],
    ["2004-06-15", "五黄土星", [6, 10], [2, 7, 11]], ["2003-06-15", "六白金星", [5, 9], [6, 10]],
    ["2002-06-15", "七赤金星", [4, 8], [5, 9]], ["2001-06-15", "八白土星", [3, 7, 12], [4, 8]],
    ["2000-06-15", "九紫火星", [2, 6, 11], [3, 7, 12]],
  ])("%s（%s）", (d, star, best, quiet) => {
    const f = buildFortune(b(d));
    const pick = (e: number) => f.months.filter((m) => m.month > 1 && m.energy === e).map((m) => m.month);
    expect(f.star).toBe(star);
    expect(pick(5)).toEqual(best);
    expect(pick(2)).toEqual(quiet);
  });
  it("個人月数：個人年数8の5月 → 13 → 4", () => expect(personalMonthNumber(8, 5)).toBe(4));
});

describe("星座の木星・四柱推命・干支", () => {
  it("木星の部屋：おひつじは5→6、おとめは12→1、うおは6→7", () => {
    expect(jupiterHouses("おひつじ座")).toEqual([5, 6]);
    expect(jupiterHouses("おとめ座")).toEqual([12, 1]);
    expect(jupiterHouses("うお座")).toEqual([6, 7]);
  });
  it("日の干支：2000-01-01 は戊午、1960-12-06 は戊辰（公開の例と合うか）", () => {
    const name = (d: string) => KAN[dayPillar(b(d)) % 10] + ETO[dayPillar(b(d)) % 12];
    expect(name("2000-01-01")).toBe("戊午");
    expect(name("1960-12-06")).toBe("戊辰");
    expect(dayKan(b("2004-06-15"))).toBe("乙");
  });
  it("生まれ年の干支", () => {
    expect(etoOf(b("2003-01-01"))).toBe("未");
    expect(etoOf(b("2004-06-15"))).toBe("申");
  });
  it("順位の平均から★", () => expect([[1, 1, 1], [5, 3, 6], [2, 7, 8], [9, 9, 9]].map((r) => rankScore(r, 9))).toEqual([5, 4, 3, 2]));
});

describe("文章がそろっているか", () => {
  it("出典の URL は重ならず、https", () => {
    const urls = METHODS.flatMap((m) => m.sources.map((s) => s.url));
    expect(new Set(urls).size).toBe(urls.length);
    expect(urls.every((u) => u.startsWith("https://"))).toBe(true);
  });
  it("どの場所・数・星座にも文がある", () => {
    for (const p of PALACES) expect(PALACE_2027[p].text.length).toBeGreaterThan(10);
    for (let n = 1; n <= 9; n++) expect(PERSONAL_YEAR[n]).toBeDefined();
    for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 22, 33]) expect(LIFE_PATH[n]).toBeDefined();
    for (const z of ZODIAC) expect(ZODIAC_LOVE[z]).toBeDefined();
    for (const k of KAN) expect(DAY_KAN[k as Kan]).toBeDefined();
    for (const e of ETO) expect(ETO_2027[e as Eto]).toBeDefined();
    for (let n = 1; n <= 12; n++) expect(JUPITER_HOUSE[n]).toBeDefined();
  });
  it("1920〜2026年のすべての日で結果が作れ、★は1〜5", () => {
    const bad: string[] = [];
    for (let t = Date.UTC(1920, 0, 1); t <= Date.UTC(2026, 11, 20); t += 86400000) {
      const d = new Date(t);
      const f = buildFortune({ year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() });
      const ok = f.categories.every((c) => c.score >= 1 && c.score <= 5 && c.text) && f.lucky.item && f.lucky.color && f.star;
      if (!ok) bad.push(d.toISOString().slice(0, 10));
    }
    expect(bad).toEqual([]);
  });
});

describe("結果とシェア", () => {
  it("同じ生年月日なら同じ結果", () => {
    expect(buildFortune(b("2004-06-15"))).toEqual(buildFortune(b("2004-06-15")));
  });
  it("ニックネームは12文字までにそろえる", () => expect(cleanNickname("  あいうえおかきくけこさしすせそ ")).toBe("あいうえおかきくけこさし"));
  it("シェアの文に生年月日が入らない", () => {
    const t = shareText(buildFortune(b("2004-06-15"), { nickname: "はる" }));
    expect(t).toContain("はる");
    expect(t).not.toMatch(/2004|06-15|6月15/);
  });
});

describe("計測", () => {
  it("決まった値だけ受け付ける", () => {
    expect(parseHit({ event: "fortune" })).toEqual({ event: "fortune" });
    expect(parseHit({ event: "share", method: "x" })).toEqual({ event: "share", method: "x" });
    expect(parseHit({ event: "share" })).toBeNull();
    expect(parseHit({ event: "share", method: "mail" })).toBeNull();
    expect(parseHit({ event: "hack" })).toBeNull();
    expect(parseHit(null)).toBeNull();
  });
  it("生年月日などを送っても、数えるのは event だけ", () => {
    expect(parseHit({ event: "fortune", birth: "2004-06-15" })).toEqual({ event: "fortune" });
  });
  it("日付は日本時間で区切る", () => {
    expect(jstDate(new Date("2026-12-31T14:59:00Z"))).toBe("2026-12-31");
    expect(jstDate(new Date("2026-12-31T15:00:00Z"))).toBe("2027-01-01");
  });
  it("数える場所（キー）", () => {
    expect(keysFor({ event: "share", method: "line" }, "2027-01-01")).toEqual([
      "count:share", "count:share:2027-01-01", "count:share:line",
    ]);
  });
});

describe("星座の絵", () => {
  it.each(ZODIAC)("%s：線がつなぐ星はすべてあり、枠からはみ出さない", (z) => {
    const c = CONSTELLATIONS[z];
    const names = Object.keys(c.stars);
    const linked = new Set(c.lines.flatMap((l) => l.split(" ")));
    expect([...linked].sort()).toEqual([...names].sort()); // 線につながらない星も、ない星への線もない
    expect(c.main.every((n) => names.includes(n))).toBe(true);
    const { stars, paths } = drawConstellation(z, 248, 144);
    expect(stars.every((s) => s.x >= 0 && s.x <= 248 && s.y >= 0 && s.y <= 144)).toBe(true);
    expect(paths.join("")).not.toMatch(/NaN|undefined/);
  });
});

describe("言葉で変わるひつじ", () => {
  it("占いの言葉すべてに、ひつじの姿と星空がある", () => {
    expect(Object.keys(POSES).sort()).toEqual(Object.values(PALACE_2027).map((p) => p.keyword).sort());
    expect(Object.keys(SKIES).sort()).toEqual(Object.values(PERSONAL_YEAR).map((p) => p.keyword).sort());
  });
  it("81通りの言葉 × 12星座の絵がすべて作れて、どれも違う", () => {
    const seen = new Set<string>();
    for (const a of Object.keys(POSES)) for (const b of Object.keys(SKIES)) for (const z of ZODIAC) {
      const svg = sheepScene(a, b, z);
      if (/NaN|undefined|Infinity/.test(svg)) throw new Error(`${a}×${b} ${z} の絵が壊れている`);
      seen.add(svg);
    }
    expect(seen.size).toBe(9 * 9 * 12);
  });
});
