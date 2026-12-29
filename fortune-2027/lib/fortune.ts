// 計算結果と文章を組み合わせて、2027年の運勢を1つにまとめる。

import {
  type BirthDate, type Palace, type Zodiac, MONTH_CENTER_2027, STARS, TARGET_YEAR, ZODIAC,
  dayKan, etoOf, honmeiStarNumber, jupiterHouses, lifePathNumber, luckyDirections, palaceInYear, palaceOnBoard,
  personalMonthNumber, personalYearNumber, zodiacOf,
} from "./astro";
import { type Seal, mayaOf } from "./maya";
import {
  type Points, AREAS, DAY_KAN, ETO_2027, JUPITER_HOUSE, LIFE_PATH, LUCKY_ITEMS,
  NUMBER_MONTH, PALACE_2027, PALACE_MONTH, PERSONAL_YEAR, STAR_NATURE, ZODIAC_LOVE,
} from "./texts";

export type Options = { nickname?: string };

/** why は★がこの数になった理由 */
export type Category = { label: string; score: number; text: string; why: string };
export type Month = { month: number; energy: number; text: string; hint: string };
/** 占い1つぶんの読み方。how は計算のしかた */
export type Reading = { name: string; value: string; how: string; text: string };

export type Fortune = {
  year: number;
  nickname: string;
  zodiac: Zodiac;
  lifePath: number;
  personalYear: number;
  star: string;
  palace: Palace;
  keyword: string; // 例：「スタート×成果」
  keywords: [string, string];
  categories: Category[]; // 総合・仕事/勉強・恋愛・金運・健康・人間関係
  months: Month[];
  actions: { todo: string[]; care: string; directions: Palace[] };
  readings: Reading[];
  /** ★には使わず、性格として見せる */
  maya: Seal & { kin: number; tone: number };
  lucky: { color: string; item: string; months: string };
};

export function cleanNickname(name: string | undefined): string {
  return (name ?? "").replace(/\s+/g, " ").trim().slice(0, 12);
}

const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;

/** 順位の平均を★にする。total は順位の数（九星は9、十二支は12）。平均が上から4割なら5、6割強なら4、9割なら3、それより下は2 */
export function rankScore(ranks: number[], total: number): number {
  const r = mean(ranks) / total;
  return r <= 0.4 ? 5 : r <= 0.62 ? 4 : r <= 0.9 ? 3 : 2;
}

export function buildFortune(birth: BirthDate, opts: Options = {}): Fortune {
  const zodiac = zodiacOf(birth);
  const lifePath = lifePathNumber(birth);
  const personalYear = personalYearNumber(birth);
  const starNo = honmeiStarNumber(birth);
  const star = STARS[starNo - 1];
  const palace = palaceInYear(starNo);
  const eto = etoOf(birth);
  const kan = dayKan(birth);
  const [h1, h2] = jupiterHouses(zodiac);

  const p = PALACE_2027[palace];
  const py = PERSONAL_YEAR[personalYear];
  const lp = LIFE_PATH[lifePath];
  const k = DAY_KAN[kan];
  const e = ETO_2027[eto];

  // ★：3 から始めて、それぞれの占いの意味に合わせて足し引きする（仕事・勉強はどの占いでも足されやすいので2から）
  const clues: [string, Points][] = [
    [`九星の「${p.keyword}」`, p.points],
    [`数秘術の「${py.keyword}」`, py.points],
    [`木星が前半「${JUPITER_HOUSE[h1].name}」の部屋`, JUPITER_HOUSE[h1].points],
    [`木星が後半「${JUPITER_HOUSE[h2].name}」の部屋`, JUPITER_HOUSE[h2].points],
    [`四柱推命の「${k.star}」`, k.points],
    [`干支の${eto}と未`, e.points],
  ];
  const texts = [py.text, ZODIAC_LOVE[zodiac], k.money, k.health, e.text];
  const areas = AREAS.map((label, i): Category => {
    const hit = clues.filter(([, pt]) => pt[label]);
    const sum = hit.reduce((a, [, pt]) => a + pt[label]!, 0);
    return {
      label,
      score: Math.min(5, Math.max(1, (i === 0 ? 2 : 3) + sum)),
      text: texts[i],
      why: hit.length ? hit.map(([name, pt]) => `${name} ${pt[label]! > 0 ? "＋1" : "−1"}`).join("、") : "足し引きなし",
    };
  });
  const [starScore, etoScore] = [rankScore(p.ranks, 9), rankScore(e.ranks, 12)];
  const total: Category = {
    label: "総合運",
    score: Math.round((starScore + etoScore) / 2),
    text: p.text,
    why: `九星（3つの順位の平均${mean(p.ranks).toFixed(1)}位＝${starScore}）と干支（2つの順位の平均${mean(e.ranks).toFixed(1)}位＝${etoScore}）の間`,
  };

  const months = MONTH_CENTER_2027.map((center, i): Month => {
    const m = PALACE_MONTH[palaceOnBoard(starNo, center)];
    return { month: i + 1, energy: m.energy, text: m.text, hint: NUMBER_MONTH[personalMonthNumber(personalYear, i + 1)] };
  });

  const readings: Reading[] = [
    { name: "九星気学", value: star, how: `生まれ年（立春で区切る）から。2027年の盤では「${palace}」に入る`, text: `${STAR_NATURE[starNo]}。2027年は「${p.keyword}」の年。` },
    { name: "数秘術", value: `運命数 ${lifePath}・2027年の数 ${personalYear}`, how: "生年月日の数字を全部足すと運命数、誕生月日と2027の数字を足すと今年の数", text: `${lp.nature}。2027年は「${py.keyword}」の年。` },
    { name: "西洋占星術", value: zodiac, how: "太陽星座から数えて、木星が何番目の部屋を通るか（しし座→7月26日からおとめ座）", text: `前半は「${JUPITER_HOUSE[h1].name}」の部屋で、${JUPITER_HOUSE[h1].text}時期。後半は「${JUPITER_HOUSE[h2].name}」の部屋で、${JUPITER_HOUSE[h2].text}時期。` },
    { name: "四柱推命（日干）", value: `${kan}・${k.star}`, how: `生まれた日の十干と、2027年の十干「丁」の関係`, text: `${k.image}のような人。${k.theme}。` },
    { name: "干支", value: `${eto}年生まれ`, how: "生まれ年の十二支と、2027年の未の関係", text: `${e.relation}。` },
  ];

  const itemIndex = (ZODIAC.indexOf(zodiac) * 3 + lifePath * 7 + personalYear) % LUCKY_ITEMS.length;

  return {
    year: TARGET_YEAR,
    nickname: cleanNickname(opts.nickname),
    zodiac,
    lifePath,
    personalYear,
    star,
    palace,
    keyword: `${p.keyword}×${py.keyword}`,
    keywords: [p.keyword, py.keyword],
    categories: [total, ...areas],
    months,
    actions: { todo: [p.todo, py.todo, k.advice], care: p.care, directions: luckyDirections(starNo) },
    readings,
    maya: mayaOf(birth),
    lucky: { color: lp.color, item: LUCKY_ITEMS[itemIndex], months: months.filter((m) => m.energy === 5).map((m) => `${m.month}月`).join("・") },
  };
}

export const stars = (n: number) => "★".repeat(n) + "☆".repeat(5 - n);

/** シェア用の短い文。生年月日は入れない */
export function shareText(f: Fortune): string {
  const who = f.nickname ? `${f.nickname}の` : "わたしの";
  const [total] = f.categories;
  return `${who}2027年は「${f.keyword}」の年！ 総合運${stars(total.score)} ラッキーカラーは${f.lucky.color}。#2027年の占い`;
}
