// 結果カードの絵。前の言葉（九星）で「ひつじの姿と背景」が、後ろの言葉（数秘術）で「毛の中の星空」が変わる。
// 9 × 9 の言葉 × 12星座 = 972通りを、画像ではなく部品の組み合わせで描く。
// SVG の文字列を作る。使うのはこのファイルの決まった部品だけで、利用者が入れた文字は混ぜない。

import type { Zodiac } from "./astro";
import { type Drawn, drawConstellation } from "./constellations";

export const INK = "#17102b";
const SKIN = "#ffe3cf";
export const CREAM = "#fff6e6";
const NIGHT = ["#2b2a78", "#6a4bb8", "#e58bb8"];
const COLORS = ["#ffe45e", "#7df0dc", "#ff9ec9", "#9fd0ff", "#ffb26b"];

// ---- 図形の部品 ----

const f = (n: number) => Math.round(n * 10) / 10;
export const times = <T,>(n: number, make: (i: number) => T) => Array.from({ length: n }, (_, i) => make(i));

type Shape = (x: number, y: number, r: number) => string;

/** 四つの角がとがった、きらっとした星 */
export const spark: Shape = (x, y, r) => {
  const q = r * 0.14;
  return `M${f(x)} ${f(y - r)}Q${f(x + q)} ${f(y - q)} ${f(x + r)} ${f(y)}Q${f(x + q)} ${f(y + q)} ${f(x)} ${f(y + r)}Q${f(x - q)} ${f(y + q)} ${f(x - r)} ${f(y)}Q${f(x - q)} ${f(y - q)} ${f(x)} ${f(y - r)}Z`;
};
export const heart: Shape = (x, y, r) =>
  `M${f(x)} ${f(y + r * 0.9)}C${f(x - r * 1.7)} ${f(y - r * 0.3)} ${f(x - r * 0.7)} ${f(y - r * 1.3)} ${f(x)} ${f(y - r * 0.4)}C${f(x + r * 0.7)} ${f(y - r * 1.3)} ${f(x + r * 1.7)} ${f(y - r * 0.3)} ${f(x)} ${f(y + r * 0.9)}Z`;
const block: Shape = (x, y, r) => `M${f(x - r)} ${f(y - r)}h${f(2 * r)}v${f(2 * r)}h${f(-2 * r)}Z`;
export const star5: Shape = (x, y, r) =>
  "M" + times(10, (i) => {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const q = i % 2 ? r * 0.48 : r;
    return `${f(x + q * Math.cos(a))} ${f(y + q * Math.sin(a))}`;
  }).join("L") + "Z";

export const line = (d: string, color = INK, width = 2.4, attrs = "") =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" ${attrs}/>`;

/** もこもこ：だ円のまわりに丸を並べる */
export const puffs = (cx: number, cy: number, rx: number, ry: number, n: number, r: number) =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"/>` +
  times(n, (i) => {
    const a = (i * 2 * Math.PI) / n - Math.PI / 2;
    return `<circle cx="${f(cx + rx * Math.cos(a))}" cy="${f(cy + ry * Math.sin(a))}" r="${r}"/>`;
  }).join("");

/** 中心から外へ向かう線（花火・朝日の光） */
export const raysFrom = (x: number, y: number, r0: number, r1: number, angles: number[], color: string, width: number) =>
  angles.map((a) => line(`M${f(x + r0 * Math.cos(a))} ${f(y + r0 * Math.sin(a))}L${f(x + r1 * Math.cos(a))} ${f(y + r1 * Math.sin(a))}`, color, width)).join("");

// ---- ひつじ ----

const EYES = {
  open: `<g fill="${INK}"><circle cx="-12" r="3.4"/><circle cx="12" r="3.4"/></g><g fill="#fff"><circle cx="-11" cy="-1.2" r="1.1"/><circle cx="13" cy="-1.2" r="1.1"/></g>`,
  happy: line("M-17 2q5-7 10 0M7 2q5-7 10 0"),
  sleep: line("M-17 1q5 5 10 0M7 1q5 5 10 0"),
  wide: `<g fill="#fff" stroke="${INK}" stroke-width="2"><circle cx="-12" r="6.5"/><circle cx="12" r="6.5"/></g><g fill="${INK}"><circle cx="-12" r="2.6"/><circle cx="12" r="2.6"/></g>`,
  shades: line("M-26-4H26", INK, 3) + `<path d="${star5(-13, 0, 12)}${star5(13, 0, 12)}" fill="${INK}"/><path d="${star5(-13, 0, 6)}${star5(13, 0, 6)}" fill="#ff5f9e"/>`,
};

export const face = (eyes: keyof typeof EYES, wool = CREAM) =>
  `<g fill="${SKIN}"><ellipse cx="-37" cy="-6" rx="15" ry="8" transform="rotate(-18 -37 -6)"/><ellipse cx="37" cy="-6" rx="15" ry="8" transform="rotate(18 37 -6)"/></g>` +
  `<g fill="#ffb9b0"><ellipse cx="-38" cy="-5" rx="9" ry="4" transform="rotate(-18 -38 -5)"/><ellipse cx="38" cy="-5" rx="9" ry="4" transform="rotate(18 38 -5)"/></g>` +
  `<path d="M-28-8Q-28-28 0-28T28-8Q27 30 0 31T-28-8Z" fill="${SKIN}"/>` +
  `<g fill="${wool}"><circle cx="-17" cy="-25" r="12"/><circle cy="-30" r="14"/><circle cx="17" cy="-25" r="12"/></g>` +
  EYES[eyes] +
  `<g fill="#ff9aa8" opacity=".75"><ellipse cx="-19" cy="11" rx="5.5" ry="3.4"/><ellipse cx="19" cy="11" rx="5.5" ry="3.4"/></g>` +
  line("M-4 9Q0 12 4 9M0 11V15M-6 16Q-3 20 0 15Q3 20 6 16", INK, 2);

const LEGS = {
  stand: line("M128 262V300M160 262V304M200 262V304M232 262V300", INK, 20),
  run: line("M130 256L104 290M158 262L140 300M206 262L228 298M236 254L264 284", INK, 20),
  lie: "",
};

type Pose = {
  note: string;
  /** カードの背景（上の色, 下の色） */
  bg: [string, string];
  eyes: keyof typeof EYES;
  wool?: string[];
  woolAcross?: boolean;
  shifting?: boolean;
  size?: [number, number];
  legs?: keyof typeof LEGS;
  /** ひつじ全体の置き方と動き */
  place?: string;
  motion?: string;
  back?: string;
  front?: string;
  onHead?: string;
};

const apple = ([x, y]: number[]) =>
  `<g transform="translate(${x} ${y})"><path d="M0-9C-5-15-16-11-13 2-11 12-4 14 0 11 4 14 11 12 13 2 16-11 5-15 0-9Z" fill="#f2433d"/>${line("M0-9Q0-15 3-18")}<path d="M2-14Q10-22 15-15Q8-9 2-14Z" fill="#3f9b46"/></g>`;
const butterfly = ([color, x, y, turn]: [string, number, number, number], i: number) =>
  `<g transform="translate(${x} ${y}) rotate(${turn})"><g class="s-float" style="animation-delay:-${i}s"><g fill="${color}"><ellipse cx="-9" cy="-5" rx="10" ry="8" transform="rotate(30 -9 -5)"/><ellipse cx="9" cy="-5" rx="10" ry="8" transform="rotate(-30 9 -5)"/><ellipse cx="-6" cy="7" rx="6" ry="7"/><ellipse cx="6" cy="7" rx="6" ry="7"/></g>${line("M0-9V11", INK, 3)}</g></g>`;

/** 前の言葉 → ひつじの姿と背景 */
export const POSES: Record<string, Pose> = {
  転換点: {
    note: "夜から朝の色に変わる毛で、道しるべの前に立つひつじ",
    bg: ["#cbdcff", "#ffd9bf"], eyes: "open", wool: ["#1f2a6e", "#7a3f9e", "#d2603f"], woolAcross: true,
    front: `${line("M318 104V304", "#8a5a34", 8)}<path d="M296 112H338l14 13-14 13H296Z" fill="#ffe45e"/><path d="M340 144H298l-14 13 14 13H340Z" fill="#8fe3d6"/>`,
  },
  充実: {
    note: "いつもよりふっくらして、鈴をつけたひつじ",
    bg: ["#ffe9a0", "#ffd0b0"], eyes: "happy", size: [122, 86],
    front: `${line("M152 278Q180 294 208 278", "#e23f4e", 7)}<circle cx="180" cy="292" r="11" fill="#ffc021"/><circle cx="180" cy="294" r="2.5" fill="${INK}"/>` +
      [[26, 110], [338, 96], [330, 250], [30, 238]].map(([x, y], i) => `<path class="s-twinkle" fill="#ff9d3c" d="${spark(x, y, i % 2 ? 9 : 13)}"/>`).join(""),
  },
  実り: {
    note: "毛に赤い実がたくさんなったひつじ",
    bg: ["#d3f0bd", "#fff0b0"], eyes: "happy",
    front: [[74, 128], [96, 214], [286, 120], [270, 214], [180, 66], [58, 176], [306, 172]].map(apple).join(""),
  },
  変化: {
    note: "毛の色がゆっくり移り変わるひつじ",
    bg: ["#bdf1ea", "#ffcfe8"], eyes: "open", wool: ["#14678c", "#6a3fb5", "#c0367f"], shifting: true,
    front: ([["#ff8a3c", 44, 92, -20], ["#3d8bff", 322, 84, 16], ["#ff5f9e", 330, 236, -8]] as [string, number, number, number][]).map(butterfly).join(""),
  },
  注目: {
    note: "スポットライトを浴びる、星のサングラスのひつじ",
    bg: ["#ffc4e1", "#ffe38f"], eyes: "shades",
    back: `<g fill="#fffbd6" opacity=".8"><path class="s-twinkle" d="M20-10H60L250 312H110Z"/><path class="s-twinkle" d="M340-10H300L110 312H250Z"/></g><ellipse cx="180" cy="302" rx="130" ry="14" fill="#ff8fbd"/>`,
  },
  充電: {
    note: "コードをつないで、丸くなって眠るひつじ",
    bg: ["#c5c8ff", "#ecd4ff"], eyes: "sleep", legs: "lie", place: "translate(0 14)", motion: "s-breathe",
    front: `<path d="M150 236Q152 190 196 196Q226 202 240 232Q214 212 200 228Z" fill="#5a7bf0"/>${line("M150 236Q176 222 204 230", CREAM, 10)}<circle cx="241" cy="234" r="8" fill="${CREAM}"/>` +
      line("M286 262Q330 276 322 226", INK, 4) +
      `<rect x="302" y="164" width="40" height="60" rx="8" fill="${INK}"/><rect x="314" y="156" width="16" height="9" rx="2" fill="${INK}"/><rect x="307" y="169" width="30" height="50" rx="4" fill="#fff"/>` +
      times(3, (i) => `<rect class="s-charge" style="animation-delay:${i * 0.5}s" x="310" y="${203 - i * 15}" width="24" height="12" rx="2" fill="#35c46f"/>`).join("") +
      line("M46 72H66L46 92H66M30 46H43L30 59H43", INK, 4, 'class="s-float"'), // Z z
  },
  土台: {
    note: "積んだ石の上に、どっしり立つひつじ",
    bg: ["#ecdfc6", "#cbe8c8"], eyes: "open", place: "translate(0 -26)",
    back: `<g stroke="${INK}" stroke-width="2.5"><rect x="70" y="282" width="220" height="30" rx="10" fill="#b98a5e"/><rect x="100" y="264" width="160" height="26" rx="10" fill="#d9ab76"/></g>`,
  },
  スタート: {
    note: "はちまき姿で走り出すひつじ",
    bg: ["#b5e3ff", "#ffe780"], eyes: "open", legs: "run", place: "rotate(-5 180 180)", motion: "s-jog",
    back: line("M4 120H48M-6 160H36M10 204H50", "#fff", 7, 'class="s-speed"'),
    front: `${line("M326 96V226", INK, 5)}<path d="M326 98Q344 88 358 98V134Q344 124 326 134Z" fill="#ff4f5e"/>`,
    onHead: `${line("M-29-13Q0-22 29-13", "#e8313f", 7)}<path d="M28-14L50-26 46-12 54-2Z" fill="#e8313f"/>`,
  },
  縁: {
    note: "赤い糸で、もう一匹とつながるひつじ",
    bg: ["#ffcbd8", "#ffe6c4"], eyes: "happy", place: "translate(-26 0)",
    front: `<g transform="translate(300 236) scale(.62)">${line("M-26 44V84M-8 48V88M10 48V88M28 44V84", INK, 12)}<g fill="#fffdf8">${puffs(0, 0, 46, 34, 11, 17)}</g><g transform="translate(0 22)">${face("happy", "#fffdf8")}</g></g>` +
      `${line("M176 288Q214 330 244 290T298 262", "#e8313f", 3.5)}<path d="${heart(236, 304, 9)}" fill="#e8313f"/>`,
  },
};

// ---- 毛の中の星空 ----

type Sky = {
  note: string;
  /** 毛の中に描く飾り */
  inWool?: string;
  shape?: Shape;
  starSize?: number;
  starColors?: string[];
  lineColors?: string[];
  lineWidth?: number;
  flowing?: boolean;
  still?: boolean;
  under?: string;
  over?: (d: Drawn) => string;
};

const firework = (x: number, y: number, r: number, color: string) =>
  `<g class="s-burst" style="transform-origin:${x}px ${y}px">${raysFrom(x, y, r * 0.45, r, times(10, (i) => (i * Math.PI) / 5), color, 3)}</g>`;

/** 後ろの言葉 → 毛の中の星空 */
export const SKIES: Record<string, Sky> = {
  始まり: {
    note: "毛の中の夜空に朝日がのぼります",
    inWool: `<circle cx="180" cy="262" r="92" fill="#ff9a56"/><g opacity=".5">${raysFrom(180, 262, 102, 128, times(9, (i) => Math.PI + (i * Math.PI) / 8), "#ffc27a", 6)}</g>`,
  },
  協力: {
    note: "2色の星が手をつなぎ、光が行き来します",
    starColors: ["#ffe45e", "#7df0dc"], lineColors: ["#d8fff6"],
    over: (d) => d.paths.map((p) => `<circle class="s-runner" r="4" fill="#fff"><animateMotion dur="4s" repeatCount="indefinite" path="${p}" keyPoints="0;1;0" keyTimes="0;.5;1" calcMode="linear"/></circle>`).join(""),
  },
  表現: {
    note: "線も星もカラフルに、絵の具が飛びます",
    starColors: COLORS, lineColors: COLORS, lineWidth: 3,
    inWool: [[92, 120, 17], [112, 222, 13], [262, 104, 20], [286, 196, 15], [232, 82, 9], [80, 176, 9]]
      .map(([x, y, r], i) => `<g fill="${COLORS[i % 5]}" opacity=".55"><circle cx="${x}" cy="${y}" r="${r}"/><circle cx="${f(x + r * 1.3)}" cy="${f(y - r * 0.9)}" r="${f(r * 0.3)}"/></g>`).join(""),
  },
  変化: {
    note: "星座の線が流れ、流れ星が走ります",
    flowing: true, lineWidth: 2.4,
    inWool: [[250, 70], [150, 60], [310, 130]]
      .map(([x, y], i) => `<g class="s-shoot" style="animation-delay:-${f(i * 1.1)}s">${line(`M${x} ${y}l34-22`, "#fff", 3)}<circle cx="${x}" cy="${y}" r="3.5" fill="#fff"/></g>`).join(""),
  },
  積み上げ: {
    note: "星がブロックになって積み上がります",
    shape: block, starSize: 0.62, still: true,
    inWool: [[78, 3], [96, 4], [114, 2], [246, 2], [264, 4], [282, 3]]
      .map(([x, n], k) => times(n, (i) => `<rect x="${x}" y="${232 - i * 17}" width="15" height="15" rx="3" fill="${COLORS[(i + k) % 5]}"/>`).join("")).join(""),
  },
  信頼: { note: "星がハートになり、太い線で結ばれます", shape: heart, starSize: 0.95, starColors: ["#ff9ec9"], lineColors: ["#ffd3e6"], lineWidth: 4 },
  探究: {
    note: "虫めがねで星をのぞき、土星も見つかります",
    inWool: `<g transform="translate(276 200) rotate(-18)"><circle r="14" fill="#ffb26b"/><ellipse rx="25" ry="6" fill="none" stroke="#ffe9c4" stroke-width="3.5"/></g>`,
    over: (d) => {
      const s = d.stars.find((x) => x.main) ?? d.stars[0];
      return `${line(`M${f(s.x + 17)} ${f(s.y + 17)}l17 17`, "#ffb26b", 8)}<circle cx="${s.x}" cy="${s.y}" r="23" fill="#bfe8ff" fill-opacity=".3" stroke="#fff" stroke-width="4"/>`;
    },
  },
  成果: {
    note: "金の星が光り、花火が上がります",
    shape: star5, starSize: 1.15, starColors: ["#ffd21f"], lineColors: ["#ffd25e"], lineWidth: 2.6,
    inWool: firework(92, 124, 24, "#ff9ec9") + firework(274, 112, 28, "#7df0dc") + firework(268, 208, 19, "#ffb26b"),
  },
  仕上げ: {
    note: "星座が金の輪で囲まれ、できあがりの印がつきます",
    under: `<ellipse cx="92" cy="53" rx="112" ry="72" fill="none" stroke="#ffd25e" stroke-width="4"/><ellipse cx="92" cy="53" rx="104" ry="65" fill="none" stroke="#ffd25e" stroke-width="1.5" stroke-dasharray="2 7" stroke-linecap="round"/>`,
    over: () => `<circle cx="186" cy="98" r="15" fill="#ffd21f"/>${line("M179 98l5 6 9-11", INK, 3.5)}`,
  },
};

function constellation(zodiac: Zodiac, sky: Sky): string {
  const d = drawConstellation(zodiac, 184, 106);
  const lines = sky.lineColors ?? ["#ffe89a"];
  const colors = sky.starColors ?? ["#ffe45e"];
  const shape = sky.shape ?? spark;
  return (
    `<g transform="translate(88 88)">${sky.under ?? ""}` +
    d.paths.map((p, i) => line(p, lines[i % lines.length], sky.lineWidth ?? 2, sky.flowing ? 'class="s-flow" stroke-dasharray="7 6"' : "")).join("") +
    d.stars.map((s, i) => `<path ${sky.still ? "" : `class="s-twinkle" style="animation-delay:-${f((i * 0.6) % 3)}s"`} fill="${colors[i % colors.length]}" d="${shape(s.x, s.y, (s.main ? 12.5 : 7.5) * (sky.starSize ?? 1))}"/>`).join("") +
    `${sky.over?.(d) ?? ""}</g>`
  );
}

/** 毛の夜空に散らす小さな星 */
const DUST = times(44, (i) => `<circle cx="${f(24 + ((i * 0.75488) % 1) * 312)}" cy="${f(50 + ((i * 0.56984) % 1) * 230)}" r="${[0.9, 1.3, 2][i % 3]}" fill="#fff" opacity=".85"/>`).join("");

function woolBody(id: string, pose: Partial<Pose>, inside: string): string {
  const [c0, c1, c2] = pose.wool ?? NIGHT;
  const [rx, ry] = pose.size ?? [112, 80];
  return (
    `<defs><linearGradient id="${id}-g" x1="0" y1="0" x2="${pose.woolAcross ? 1 : 0}" y2="${pose.woolAcross ? 0.2 : 1}"><stop offset="0" stop-color="${c0}"/><stop offset=".6" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient>` +
    `<clipPath id="${id}-c">${puffs(180, 172, rx, ry, 14, 34)}</clipPath></defs>` +
    `<g clip-path="url(#${id}-c)"><rect class="${pose.shifting ? "s-hue" : ""}" x="10" y="30" width="340" height="280" fill="url(#${id}-g)"/>${DUST}${inside}</g>`
  );
}

/** 結果カードの絵（360×320 の SVG の中身） */
export function sheepScene(front: string, back: string, zodiac: Zodiac): string {
  const pose = POSES[front];
  const sky = SKIES[back];
  if (!pose || !sky) throw new Error(`絵がない言葉です：${front}×${back}`);
  const legs = pose.legs ?? "stand";
  return (
    (pose.back ?? "") +
    `<g transform="${pose.place ?? ""}"><g class="${pose.motion ?? ""}">${LEGS[legs]}${woolBody("sheep", pose, sky.inWool ?? "")}${constellation(zodiac, sky)}` +
    `<g transform="translate(180 ${legs === "lie" ? 258 : 250}) scale(1.08)">${face(pose.eyes)}${pose.onHead ?? ""}</g></g></g>` +
    (pose.front ?? "")
  );
}

/** 星座のない、いつものひつじ（おみくじ・タロット用。360×320 の中に描く）。id は1ページの中で重ならないものにする */
export type Look = Pick<Pose, "eyes" | "wool" | "woolAcross" | "size" | "legs" | "onHead"> & { inside?: string };
export function plainSheep(id: string, look: Look): string {
  const legs = look.legs ?? "stand";
  return `${LEGS[legs]}${woolBody(id, look, look.inside ?? "")}<g transform="translate(180 ${legs === "lie" ? 258 : 250}) scale(1.08)">${face(look.eyes)}${look.onHead ?? ""}</g>`;
}

/** 入力画面の上からのぞくひつじ（まだ占っていないので、星座のない夜空） */
export function peekingSheep(): string {
  return `${woolBody("peek", {}, "")}<g transform="translate(180 196) scale(1.25)">${face("open")}</g>`;
}
