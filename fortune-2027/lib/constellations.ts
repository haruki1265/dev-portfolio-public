// 12星座の形。星の位置は、空での座標（赤経・赤緯）をそのまま持ち、描くときに平面に直す。
// 線のつなぎ方は、星座早見などでよく使われる形にならった（正式に決まったつなぎ方はない）。

import type { Zodiac } from "./astro";

type Constellation = {
  /** 星の名前（バイエル符号など）→ [赤経（時）, 赤緯（度）]。大きく描く星は main に書く */
  stars: Record<string, [number, number]>;
  main: string[];
  /** 星を順につないだ線 */
  lines: string[];
};

export const CONSTELLATIONS: Record<Zodiac, Constellation> = {
  おひつじ座: {
    stars: { a: [2.12, 23.5], b: [1.91, 20.8], g: [1.89, 19.3], c: [2.83, 27.3] },
    main: ["a", "b"],
    lines: ["c a b g"],
  },
  おうし座: {
    stars: { a: [4.6, 16.5], th: [4.48, 15.9], g: [4.33, 15.6], d: [4.38, 17.5], e: [4.48, 19.2], b: [5.44, 28.6], z: [5.63, 21.1], l: [4.01, 12.5], o: [3.41, 9.0] },
    main: ["a", "b"],
    lines: ["z a th g d e b", "g l o"],
  },
  ふたご座: {
    stars: { a: [7.58, 31.9], b: [7.76, 28.0], g: [6.63, 16.4], m: [6.38, 22.5], e: [6.73, 25.1], d: [7.34, 22.0], z: [7.07, 20.6], t: [7.19, 30.2], k: [7.74, 24.4], u: [7.6, 26.9], l: [7.3, 16.5], h: [6.25, 22.5], x: [6.75, 12.9], n: [6.48, 20.2] },
    main: ["a", "b", "g"],
    lines: ["a t e m h", "e n", "t u b", "u k", "u d z g", "d l x"],
  },
  かに座: {
    stars: { a: [8.97, 11.9], d: [8.74, 18.2], g: [8.72, 21.5], i: [8.78, 28.8], b: [8.28, 9.2] },
    main: ["b", "d"],
    lines: ["i g d a", "d b"],
  },
  しし座: {
    stars: { a: [10.14, 12.0], h: [10.12, 16.8], g: [10.33, 19.8], z: [10.28, 23.4], m: [9.88, 26.0], e: [9.76, 23.8], d: [11.24, 20.5], th: [11.24, 15.4], b: [11.82, 14.6] },
    main: ["a", "b", "g"],
    lines: ["e m z g h a th b d g", "d th"],
  },
  おとめ座: {
    stars: { a: [13.42, -11.2], g: [12.69, -1.4], h: [12.33, -0.7], b: [11.84, 1.8], d: [12.93, 3.4], e: [13.04, 11.0], z: [13.58, -0.6], th: [13.17, -5.5], t: [14.03, 1.5], s: [14.77, 1.9], i: [14.27, -6.0], m: [14.72, -5.7] },
    main: ["a", "e", "g"],
    lines: ["b h g th a i m", "g d e", "d z t s"],
  },
  てんびん座: {
    stars: { a: [14.85, -16.0], b: [15.28, -9.4], g: [15.59, -14.8], s: [15.07, -25.3], u: [15.62, -28.1], t: [15.64, -29.8] },
    main: ["a", "b"],
    lines: ["s a b g u t", "a g"],
  },
  さそり座: {
    stars: { b: [16.09, -19.8], d: [16.01, -22.6], p: [15.98, -26.1], s: [16.35, -25.6], a: [16.49, -26.4], t: [16.6, -28.2], e: [16.84, -34.3], m: [16.87, -38.0], z: [16.91, -42.4], h: [17.2, -43.2], th: [17.62, -43.0], i: [17.79, -40.1], k: [17.71, -39.0], l: [17.56, -37.1] },
    main: ["a", "l"],
    lines: ["b d p", "d s a t e m z h th i k l"],
  },
  いて座: {
    stars: { g: [18.1, -30.4], d: [18.35, -29.8], e: [18.4, -34.4], l: [18.47, -25.4], f: [18.76, -27.0], s: [18.92, -26.3], t: [19.12, -27.7], z: [19.04, -29.9], m: [18.23, -21.1] },
    main: ["e", "s"],
    lines: ["m l d g e z t s f l", "d e", "d f z"],
  },
  やぎ座: {
    stars: { a: [20.3, -12.5], b: [20.35, -14.8], ps: [20.77, -25.3], w: [20.86, -26.9], z: [21.44, -22.4], d: [21.78, -16.1], g: [21.67, -16.7], i: [21.37, -16.8], th: [21.1, -17.2] },
    main: ["d", "b"],
    lines: ["a b ps w z d g i th b"],
  },
  みずがめ座: {
    stars: { e: [20.79, -9.5], b: [21.53, -5.6], a: [22.1, -0.3], g: [22.36, -1.4], z: [22.48, 0.0], h: [22.59, -0.1], p: [22.42, 1.4], l: [22.88, -7.6], t: [22.83, -13.6], d: [22.91, -15.8], x: [23.16, -21.2], th: [22.28, -7.8], i: [22.11, -13.9] },
    main: ["a", "b", "d"],
    lines: ["e b a g z h l t d x", "z p", "a th", "b i"],
  },
  うお座: {
    // 赤経0時をまたぐので、23時台は負の数で書く（23.99時 → -0.01）
    stars: { a: [2.03, 2.8], o: [1.76, 9.2], h: [1.52, 15.3], f: [1.23, 24.6], u: [1.32, 27.3], t: [1.19, 30.1], n: [1.69, 5.5], e: [1.05, 7.9], d: [0.81, 7.6], w: [-0.01, 6.9], i: [-0.33, 5.6], th: [-0.53, 6.4], g: [-0.71, 3.3], k: [-0.55, 1.3], l: [-0.3, 1.8] },
    main: ["h", "g", "a"],
    lines: ["g k l i th g", "i w d e n a o h f u t f"],
  },
};

export type Drawn = {
  stars: { x: number; y: number; main: boolean }[];
  paths: string[];
};

/** 星座を w×h の枠いっぱいに、形を保ったまま中央に置く。空を見上げた向き（東が左）で描く */
export function drawConstellation(zodiac: Zodiac, w: number, h: number): Drawn {
  const c = CONSTELLATIONS[zodiac];
  const names = Object.keys(c.stars);
  const decs = names.map((n) => c.stars[n][1]);
  const mid = (Math.min(...decs) + Math.max(...decs)) / 2;
  const squeeze = Math.cos((mid * Math.PI) / 180); // 極に近いほど赤経1時間の幅がせまい
  const raw = names.map((n) => [-c.stars[n][0] * 15 * squeeze, -c.stars[n][1]]);
  const xs = raw.map((p) => p[0]);
  const ys = raw.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const scale = Math.min(w / (x1 - x0), h / (y1 - y0));
  const round = (n: number) => Math.round(n * 10) / 10;
  const at = Object.fromEntries(
    names.map((n, i) => [
      n,
      { x: round(w / 2 + (raw[i][0] - (x0 + x1) / 2) * scale), y: round(h / 2 + (raw[i][1] - (y0 + y1) / 2) * scale) },
    ]),
  );
  return {
    stars: names.map((n) => ({ ...at[n], main: c.main.includes(n) })),
    paths: c.lines.map((l) => "M" + l.split(" ").map((n) => `${at[n].x} ${at[n].y}`).join("L")),
  };
}
