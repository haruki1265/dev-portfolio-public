// 生年月日から「星座」「数秘術の数」「九星」を計算する。
// どれも生年月日だけで決まる計算で、乱数は使わない（同じ人は何度占っても同じ結果になる）。

export type BirthDate = { year: number; month: number; day: number };

export const TARGET_YEAR = 2027;

/** "YYYY-MM-DD" を読む。ありえない日付（2/30 など）や範囲外は null */
export function parseBirthDate(text: string, today: Date = new Date()): BirthDate | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text.trim());
  if (!m) return null;
  const [year, month, day] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (year < 1900) return null;
  const d = new Date(Date.UTC(year, month - 1, day));
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) return null;
  // 未来の日付は受け付けない（日付だけで比べる）
  const t = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  if (d.getTime() > t) return null;
  return { year, month, day };
}

// ---- 星座 ----

export const ZODIAC = [
  "おひつじ座", "おうし座", "ふたご座", "かに座", "しし座", "おとめ座",
  "てんびん座", "さそり座", "いて座", "やぎ座", "みずがめ座", "うお座",
] as const;
export type Zodiac = (typeof ZODIAC)[number];

// 各星座の始まりの日（月, 日）。日本の占いでよく使われる区切り（年によって1日ずれることがある）
const ZODIAC_START: [number, number][] = [
  [3, 21], [4, 20], [5, 21], [6, 22], [7, 23], [8, 23],
  [9, 23], [10, 24], [11, 23], [12, 22], [1, 20], [2, 19],
];

export function zodiacOf({ month, day }: BirthDate): Zodiac {
  const md = month * 100 + day;
  // 始まりの日が md 以下のうち、いちばん遅いもの。1/1〜1/19 は前の年のやぎ座
  let best = 9; // やぎ座
  let bestStart = -1;
  ZODIAC_START.forEach(([m, d], i) => {
    const s = m * 100 + d;
    if (s <= md && s > bestStart) {
      best = i;
      bestStart = s;
    }
  });
  return ZODIAC[best];
}

// ---- 数秘術 ----

const digitSum = (n: number) => String(n).split("").reduce((a, c) => a + Number(c), 0);

/** 1桁になるまで足す。keepMaster のときは 11・22・33 で止める */
export function reduceNumber(n: number, keepMaster: boolean): number {
  let x = n;
  while (x > 9) {
    if (keepMaster && (x === 11 || x === 22 || x === 33)) return x;
    x = digitSum(x);
  }
  return x;
}

/** 運命数（ライフパスナンバー）：生年月日の数字を全部足す。1〜9・11・22・33 */
export function lifePathNumber({ year, month, day }: BirthDate): number {
  return reduceNumber(digitSum(year) + digitSum(month) + digitSum(day), true);
}

/** 個人月数（パーソナルマンス）：個人年数＋月。1〜9 */
export const personalMonthNumber = (personalYear: number, month: number) => reduceNumber(personalYear + month, false);

/** 2027年の個人年数（パーソナルイヤー）：誕生月日の数字と 2027 の数字を足す。1〜9 */
export function personalYearNumber({ month, day }: BirthDate, target = TARGET_YEAR): number {
  return reduceNumber(digitSum(month) + digitSum(day) + digitSum(target), false);
}

// ---- 九星気学 ----

export const STARS = [
  "一白水星", "二黒土星", "三碧木星", "四緑木星", "五黄土星",
  "六白金星", "七赤金星", "八白土星", "九紫火星",
] as const;
export type Star = (typeof STARS)[number];

// 立春が2月4日でない年（日本時間）。天文計算ライブラリ（PyEphem）で1920〜2027年を計算して作った表。
// 2027年は2月4日10時46分で、国立天文台の暦要項と一致する。
const RISSHUN_FEB3 = [2021, 2025];
const RISSHUN_FEB5 = [
  1920, 1923, 1924, 1927, 1928, 1931, 1932, 1935, 1936, 1939, 1940, 1943, 1944, 1947, 1948,
  1951, 1952, 1956, 1960, 1964, 1968, 1972, 1976, 1980, 1984,
];
export const risshunDay = (year: number) => (RISSHUN_FEB3.includes(year) ? 3 : RISSHUN_FEB5.includes(year) ? 5 : 4);

/** 本命星。九星気学の1年は立春から始まるので、それより前の生まれは前の年の星になる（立春の日の生まれは、時刻を見ずに新しい年とする） */
export function honmeiStarNumber({ year, month, day }: BirthDate): number {
  return centerStarOfYear(month < 2 || (month === 2 && day < risshunDay(year)) ? year - 1 : year);
}

/** その年の真ん中（中宮）に入る星。2026 は一白、2027 は九紫 */
export function centerStarOfYear(year: number): number {
  const n = (11 - (year % 9)) % 9;
  return n === 0 ? 9 : n;
}

// 九星の盤で、中宮の次に星が回っていく順番（飛泊）
export const PALACES = ["中宮", "西北", "西", "東北", "南", "北", "西南", "東", "東南"] as const;
export type Palace = (typeof PALACES)[number];

const mod = (n: number, m: number) => ((n % m) + m) % m;

/** 真ん中に center の星が入る盤で、star がどこに入るか */
export const palaceOnBoard = (star: number, center: number): Palace => PALACES[mod(star - center, 9)];

/** 本命星が、その年の盤のどこに入るか */
export const palaceInYear = (star: number, year = TARGET_YEAR): Palace => palaceOnBoard(star, centerStarOfYear(year));

/** 2027年1〜12月の月の盤で、真ん中に入る星。月の盤は毎月4〜8日ごろ（節入り）に切り替わる */
export const MONTH_CENTER_2027 = [3, 5, 4, 3, 2, 1, 9, 8, 7, 6, 5, 4] as const;

export const OPPOSITE: Partial<Record<Palace, Palace>> = {
  北: "南", 南: "北", 東: "西", 西: "東", 西北: "東南", 東南: "西北", 西南: "東北", 東北: "西南",
};
// 2027年の、だれにとっても避ける方位：五黄殺（五黄が入る北）、暗剣殺（その反対の南）、歳破（未の反対の丑がある東北）
export const BAD_DIRECTIONS_2027: Palace[] = ["北", "南", "東北"];

// 九星の五行（木0 火1 土2 金3 水4）。隣どうしが「生み出す・生み出される」関係
const STAR_ELEMENT = [4, 2, 0, 0, 2, 3, 3, 2, 1];

/** 2027年の吉方位：本命星と相性のよい星が入り、凶方位にも、自分の星の方位とその反対にも当たらない所 */
export function luckyDirections(star: number): Palace[] {
  const own = palaceInYear(star);
  return PALACES.filter((p, offset) => {
    if (p === "中宮" || p === own || p === OPPOSITE[own] || BAD_DIRECTIONS_2027.includes(p)) return false;
    const there = mod(centerStarOfYear(TARGET_YEAR) + offset - 1, 9);
    return [0, 1, 4].includes(mod(STAR_ELEMENT[there] - STAR_ELEMENT[star - 1], 5));
  });
}

// ---- 西洋占星術：木星の部屋（ハウス） ----

/** 太陽星座を1番目と数えて、2027年に木星がいる部屋。しし座（〜7/25）→ おとめ座（7/26〜） */
export function jupiterHouses(zodiac: Zodiac): [number, number] {
  const z = ZODIAC.indexOf(zodiac);
  return [mod(ZODIAC.indexOf("しし座") - z, 12) + 1, mod(ZODIAC.indexOf("おとめ座") - z, 12) + 1];
}

// ---- 干支（十二支）と、四柱推命の日干 ----

export const ETO = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"] as const;
export type Eto = (typeof ETO)[number];

/** 生まれ年の十二支。ふだんの言い方に合わせて、1月1日で切り替える */
export const etoOf = ({ year }: BirthDate): Eto => ETO[mod(year - 4, 12)];

export const KAN = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"] as const;
export type Kan = (typeof KAN)[number];

/** 生まれた日の六十干支の番号（甲子が0）。ユリウス日＋49 を60で割った余り。日付は0時で切り替える */
export function dayPillar({ year, month, day }: BirthDate): number {
  const julianDay = Date.UTC(year, month - 1, day) / 86400000 + 2440588;
  return mod(julianDay + 49, 60);
}
export const dayKan = (b: BirthDate): Kan => KAN[dayPillar(b) % 10];
