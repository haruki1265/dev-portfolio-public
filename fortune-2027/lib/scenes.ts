// おみくじとタロットの絵。lib/sheep.ts の部品を使い、どれもこのサイトのために描いた（既存のタロットの絵柄は写していない）。
// 文字は入れない（画像にするとき、SVG の中では Web の書体が使えないため。名前や番号は画面と canvas の側で重ねる）。

import type { Rank } from "./omikuji";
import { type Look, CREAM, INK, face, heart, line, plainSheep, puffs, raysFrom, spark, star5, times } from "./sheep";

const GOLD = "#ffd21f";
const RED = "#e8313f";
const at = (x: number, y: number, s: number, inner: string, turn = 0) =>
  `<g transform="translate(${x} ${y}) scale(${s})${turn ? ` rotate(${turn})` : ""}">${inner}</g>`;
const circle = (x: number, y: number, r: number, fill: string, more = "") => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${more}/>`;
const rect = (x: number, y: number, w: number, h: number, fill: string, r = 6, more = "") =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${more}/>`;
const path = (d: string, fill: string, more = "") => `<path d="${d}" fill="${fill}" ${more}/>`;
const OUT = `stroke="${INK}" stroke-width="3" stroke-linejoin="round"`;
const full = (n: number, from = 0) => times(n, (i) => from + (i * 2 * Math.PI) / n);
const sun = (x: number, y: number, r: number, color = "#ffb52e") =>
  raysFrom(x, y, r * 1.2, r * 1.55, full(16), color, r * 0.12) + circle(x, y, r, color);
/** crescent：三日月 */
const crescent = (x: number, y: number, r: number, color = "#ffe45e") =>
  path(`M${x + r * 0.5} ${y - r * 0.87}A${r} ${r} 0 1 0 ${x + r * 0.5} ${y + r * 0.87}A${r * 0.8} ${r * 0.8} 0 1 1 ${x + r * 0.5} ${y - r * 0.87}Z`, color);
const stars = (list: [number, number, number][], color = "#ffe45e") =>
  list.map(([x, y, r], i) => `<path class="s-twinkle" style="animation-delay:-${i * 0.5}s" fill="${color}" d="${spark(x, y, r)}"/>`).join("");
const crown = (color = GOLD) => path("M-24-36L-28-60-12-48 0-66 12-48 28-60 24-36Z", color, OUT);
const infinity = (x: number, y: number) => line(`M${x} ${y}C${x - 14} ${y - 18} ${x - 38} ${y - 14} ${x - 38} ${y}S${x - 14} ${y + 18} ${x} ${y}S${x + 38} ${y - 14} ${x + 38} ${y}S${x + 14} ${y - 18} ${x} ${y}`, "#7a4fd0", 6);
const cup = (color: string) => path("M-18-20H18Q18 6 0 8Q-18 6-18-20Z", color, OUT) + line("M0 8V22M-12 24H12", INK, 4);
const sword = `${path("M-5-60L0-72 5-60V10H-5Z", "#cfe0f5", OUT)}${line("M-18 12H18", INK, 7)}${line("M0 14V34", "#a0632e", 8)}`;
const mountains = (y: number, c1: string, c2: string) => path(`M-10 ${y}L70 ${y - 120} 150 ${y}Z`, c1) + path(`M100 ${y}L210 ${y - 170} 370 ${y}Z`, c2) + path(`M184 ${y - 130}L210 ${y - 170} 247 ${y - 130}Q230 ${y - 118} 214 ${y - 130}Q198 ${y - 118} 184 ${y - 130}Z`, "#fff");
const ground = (color: string, y = 420) => path(`M-10 ${y}Q180 ${y - 34} 370 ${y}V570H-10Z`, color);
const flower = (x: number, y: number, r: number, petal: string) =>
  full(8).map((a) => circle(Math.round(x + r * Math.cos(a)), Math.round(y + r * Math.sin(a)), r * 0.5, petal)).join("") + circle(x, y, r * 0.7, "#8a5a34");
const bolt = (x: number, y: number, s: number) => at(x, y, s, path("M10-40L-18 6H0L-10 44 22-8H4L18-40Z", GOLD, OUT));

type Card = { bg: [string, string]; look: Look; place?: string; back?: string; front?: string };

/** カードの絵（360×560）。ひつじは真ん中に置く */
const CARDS: Card[] = [
  { // 愚者：がけの上を、包みをかついで軽やかに
    bg: ["#bfe9ff", "#fff0a8"], look: { eyes: "happy", legs: "run" }, place: "translate(36 168) scale(.72) rotate(-5 180 180)",
    back: sun(292, 112, 32) + path("M-10 404H250L280 440 262 470 290 570H-10Z", "#b98a5e") + path("M-10 404H250L262 418H-10Z", "#7cc576"),
    front: line("M226 246L306 176", "#8a5a34", 7) + circle(312, 172, 24, "#ff7f8e", OUT) + line("M300 158L322 184", INK, 3) + flower(44, 392, 9, "#fff"),
  },
  { // 魔術師：机の上に4つの道具
    bg: ["#ffe08a", "#ffc3d8"], look: { eyes: "open" }, place: "translate(54 146) scale(.7)",
    back: infinity(180, 112),
    front: rect(40, 400, 280, 20, "#b9784a", 8, OUT) + line("M66 422V500M294 422V500", "#8a5a34", 12) +
      at(70, 374, 1, cup("#ff9ec9")) + at(114, 366, 0.78, sword) + line("M240 398L254 336", "#8a5a34", 8) + path(spark(256, 330, 14), GOLD) + circle(298, 376, 21, GOLD, OUT) + path(star5(298, 376, 11), "#fff6e6"),
  },
  { // 女教皇：2本の柱の間に、月の冠
    bg: ["#b9c4ff", "#e4dcff"], look: { eyes: "sleep", onHead: at(0, -56, 1, crescent(0, 0, 17)) }, place: "translate(54 170) scale(.7)",
    back: rect(30, 100, 44, 350, "#3d3a7c", 6, OUT) + rect(286, 100, 44, 350, CREAM, 6, OUT) + rect(20, 86, 64, 20, "#3d3a7c", 5, OUT) + rect(276, 86, 64, 20, CREAM, 5, OUT) + stars([[140, 120, 9], [222, 104, 7], [180, 150, 6]], "#7a4fd0"),
    front: path("M124 400Q152 388 180 402Q208 388 236 400V452Q208 440 180 454Q152 440 124 452Z", "#fff", OUT) + line("M180 402V454", INK, 3),
  },
  { // 女帝：実った麦と、星の冠
    bg: ["#ffd3de", "#fff2a6"], look: { eyes: "happy", size: [122, 86], onHead: times(5, (i) => path(star5(-32 + i * 16, -44 - (2 - Math.abs(i - 2)) * 7, 8), GOLD, `stroke="${INK}" stroke-width="1.5"`)).join("") }, place: "translate(54 150) scale(.7)",
    back: path(heart(180, 122, 26), "#ff7f9f"),
    front: ground("#f2c14e", 424) + times(11, (i) => at(22 + i * 32, 414 + (i % 3) * 16, 1, line("M0 40V0", "#a87418", 4) + times(3, (k) => `<ellipse cx="-6" cy="${-k * 10}" rx="4" ry="7" fill="#d99a1c" transform="rotate(-30 -6 ${-k * 10})"/><ellipse cx="6" cy="${-k * 10}" rx="4" ry="7" fill="#d99a1c" transform="rotate(30 6 ${-k * 10})"/>`).join(""))).join(""),
  },
  { // 皇帝：山を背に、玉座のまえで
    bg: ["#ffc9a8", "#ffe7b8"], look: { eyes: "open", onHead: crown(), wool: ["#7c1f3a", "#c0392b", "#ef8a5a"] }, place: "translate(54 180) scale(.7)",
    back: mountains(400, "#d99b7a", "#c77f62") + path("M96 420V170Q180 110 264 170V420Z", "#9c6bd6", OUT) + path("M116 420V190Q180 146 244 190V420Z", "#c7a4f0"),
    front: ground("#a8674a", 430) + at(306, 372, 1, line("M0 60V-30", GOLD, 8) + circle(0, -42, 14, GOLD, OUT)),
  },
  { // 教皇：高い帽子と、交わる鍵
    bg: ["#d8f0dc", "#fff0c2"], look: { eyes: "sleep", onHead: path("M-22-36Q-30-66 0-96Q30-66 22-36Z", "#fff", OUT) + path(star5(0, -60, 11), GOLD) }, place: "translate(54 178) scale(.7)",
    back: path("M60 440V200Q180 60 300 200V440Z", "#f7d7a0", OUT) + path("M86 440V214Q180 104 274 214V440Z", "#fff6e6"),
    front: [40, -40].map((t) => at(180, 440, 1, circle(0, -44, 13, "none", `stroke="${GOLD}" stroke-width="8"`) + line("M0-30V44M0 28H15M0 42H12", GOLD, 8), t)).join(""),
  },
  { // 恋人：2匹とハートと太陽
    bg: ["#ffc2d6", "#ffe9b8"], look: { eyes: "happy" }, place: "translate(6 206) scale(.56)",
    back: sun(180, 118, 34) + path(heart(180, 218, 26), "#ff5f8a"),
    front: at(256, 312, 0.95, line("M-28 44V84M-10 50V90M10 50V90M28 44V84", INK, 13) + `<g fill="#fffdf8">${puffs(0, 0, 54, 40, 12, 20)}</g>` + `<g transform="translate(0 28)">${face("happy", "#fffdf8")}</g>`) + [[52, 430], [118, 446], [240, 446], [310, 430]].map(([x, y], i) => flower(x, y, 8, i % 2 ? "#fff" : "#ff9ec9")).join(""),
  },
  { // 戦車：星の屋根の車で進む
    bg: ["#a9dcff", "#ffe39a"], look: { eyes: "open", onHead: line("M-29-13Q0-22 29-13", RED, 7) }, place: "translate(66 130) scale(.64)",
    back: path("M56 160Q180 60 304 160L292 184H68Z", "#4c5fd0", OUT) + times(4, (i) => path(star5(104 + i * 51, 146 - (i % 3 ? 16 : 0), 11), GOLD)).join("") + line("M74 184V370M286 184V370", INK, 7) + line("M8 260H40M2 300H34M12 340H44", "#fff", 7, 'class="s-speed"'),
    front: path("M56 326H304L286 420H74Z", "#ff7f5e", OUT) + path(star5(180, 372, 24), GOLD, OUT) + [96, 264].map((x) => circle(x, 430, 34, CREAM, OUT) + raysFrom(x, 430, 6, 28, full(8), INK, 4) + circle(x, 430, 7, GOLD, OUT)).join(""),
  },
  { // 力：ライオンと、なかよく
    bg: ["#ffe59a", "#ffc9a0"], look: { eyes: "sleep", legs: "lie" }, place: "translate(-14 190) scale(.68)",
    back: infinity(180, 128) + ground("#8fce7e", 410),
    front: at(250, 362, 1.1, full(12).map((a) => circle(Math.round(42 * Math.cos(a)), Math.round(40 * Math.sin(a)), 17, "#d9702b")).join("") + circle(-28, -28, 10, "#f5b04c") + circle(28, -28, 10, "#f5b04c") + circle(0, 0, 38, "#f5b04c") + line("M-20-4q5-6 10 0M10-4q5-6 10 0", INK, 3) + path("M-7 8H7L0 16Z", INK) + line("M0 16Q-8 26-14 18M0 16Q8 26 14 18", INK, 3)),
  },
  { // 隠者：雪の山で灯りを持つ
    bg: ["#8f9be0", "#d9d2ff"], look: { eyes: "open", wool: ["#5d6480", "#8a90ad", "#c4c7dc"], onHead: path("M-44 6Q-48-52 0-60Q48-52 44 6Q36-32 0-34Q-36-32-44 6Z", "#4b5170", OUT) }, place: "translate(30 176) scale(.7)",
    back: stars([[60, 110, 9], [128, 86, 6], [300, 100, 8], [226, 132, 6]]) + mountains(410, "#6a74b8", "#7b86cc"),
    front: ground("#fff", 424) + line("M300 240V470", "#8a5a34", 8) + line("M300 250H272V268", INK, 4) + circle(272, 300, 46, "#ffe45e", 'opacity=".35"') + rect(256, 270, 32, 48, "#fff3b0", 6, OUT) + path(spark(272, 294, 15), "#ff9d3c"),
  },
  { // 運命の輪：大きな輪の上に
    bg: ["#c9f0ff", "#ffd8f0"], look: { eyes: "wide" }, place: "translate(72 72) scale(.6)",
    back: circle(180, 354, 112, CREAM, `stroke="${INK}" stroke-width="4"`) + circle(180, 354, 92, "#ffd76a", OUT) + raysFrom(180, 354, 16, 92, full(8), INK, 4) + full(8, Math.PI / 8).map((a, i) => path(star5(180 + 64 * Math.cos(a), 354 + 64 * Math.sin(a), 11), ["#ff5f8a", "#7a4fd0", "#2fa6a0", "#ff8a3c"][i % 4])).join("") + circle(180, 354, 20, RED, OUT),
    front: line("M58 262Q34 300 36 346M302 446Q326 408 324 362", "#7a4fd0", 6) + path("M46 252L70 250 60 274Z", "#7a4fd0") + path("M314 456L290 458 300 434Z", "#7a4fd0"),
  },
  { // 正義：天びんと剣
    bg: ["#ffd9a8", "#d7e6ff"], look: { eyes: "open", onHead: crown("#ffe9a6"), wool: ["#7c2146", "#b8425f", "#f0a08c"] }, place: "translate(54 178) scale(.7)",
    back: rect(26, 90, 26, 360, "#c9b8e8", 6, OUT) + rect(308, 90, 26, 360, "#c9b8e8", 6, OUT) + path("M52 100H308V148Q180 186 52 148Z", "#e05a6a", OUT),
    front: at(292, 380, 1.15, sword) + at(76, 340, 1, line("M0 76V-20M-40-14H40", "#b5790f", 6) + line("M-40-14L-54 22M-40-14L-26 22M40-14L26 22M40-14L54 22", INK, 2.5) + path("M-58 22H-22Q-28 40-40 40T-58 22ZM22 22H58Q52 40 40 40T22 22Z", GOLD, OUT)),
  },
  { // 吊るされた男：さかさまで、気づく
    bg: ["#c8f2e4", "#fff3b8"], look: { eyes: "open", inside: "" }, place: "translate(306 452) rotate(180) scale(.7)",
    back: line("M44 92H316", "#8a5a34", 18) + line("M62 92V470M298 92V470", "#a87148", 14) + [[90, 78], [270, 80], [200, 76]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="18" ry="9" fill="#5fb86a" transform="rotate(-20 ${x} ${y})"/>`).join("") + line("M180 98V246", "#c98a4e", 6) + circle(180, 278, 62, "#ffe45e", 'opacity=".75"'),
    front: line("M166 240Q180 252 194 240", "#c98a4e", 8),
  },
  { // 死神：古い葉が落ち、朝日がのぼる
    bg: ["#a9b4e6", "#ffd0a6"], look: { eyes: "sleep", wool: ["#23213f", "#45406e", "#8c7fb0"] }, place: "translate(44 176) scale(.7)",
    back: raysFrom(180, 404, 78, 120, times(9, (i) => Math.PI + (i * Math.PI) / 8), "#ff9a56", 8) + circle(180, 404, 64, "#ff9a56"),
    front: ground("#7b6fa8", 420) + line("M300 190V470", "#8a5a34", 8) + path("M304 192Q236 150 196 206Q250 186 300 214Z", "#dfe8f5", OUT) + [[60, 140, 20], [110, 196, -30], [40, 250, 60], [236, 120, 10]].map(([x, y, t], i) => `<ellipse class="s-float" style="animation-delay:-${i}s" cx="${x}" cy="${y}" rx="11" ry="6" fill="#d9702b" transform="rotate(${t} ${x} ${y})"/>`).join("") + at(80, 446, 1, line("M0 24V0", "#3f9b46", 4) + flower(0, -6, 9, "#fff")),
  },
  { // 節制：2つの杯の間を水が流れる
    bg: ["#bdeeff", "#ffe2f0"], look: { eyes: "sleep", wool: ["#2d6fb0", "#6fb3dc", "#d8f0ff"] }, place: "translate(54 140) scale(.7)",
    back: `<g fill="#fff" ${OUT}><path d="M96 250Q10 180 30 120Q70 150 92 154Q60 126 66 100Q124 150 130 230Z"/><path d="M264 250Q350 180 330 120Q290 150 268 154Q300 126 294 100Q236 150 230 230Z"/></g>` + path(star5(180, 116, 16), GOLD, OUT),
    front: ground("#7cc6e8", 440) + line("M112 372Q180 330 248 420", "#3d9be0", 12) + line("M112 372Q180 330 248 420", "#d5f1ff", 4, 'class="s-flow" stroke-dasharray="7 6"') + at(98, 384, 1.25, cup("#ffd76a"), 50) + at(254, 432, 1.25, cup("#ff9ec9")),
  },
  { // 悪魔：角とハートの鎖
    bg: ["#c79ae8", "#ff9f9f"], look: { eyes: "shades", wool: ["#3a1140", "#7d1f55", "#d14a5e"], onHead: path("M-24-30Q-44-46-36-72Q-22-50-8-42Z", RED, OUT) + path("M24-30Q44-46 36-72Q22-50 8-42Z", RED, OUT) }, place: "translate(54 166) scale(.7)",
    back: [[60, 150], [300, 150], [180, 104]].map(([x, y], i) => `<path class="s-twinkle" style="animation-delay:-${i}s" d="M${x} ${y + 26}Q${x - 24} ${y + 6} ${x} ${y - 28}Q${x + 24} ${y + 6} ${x} ${y + 26}Z" fill="#ff8a3c"/>`).join(""),
    front: ground("#6a2f6e", 430) + line("M286 322Q340 350 306 410", RED, 7) + path("M298 404L320 408 306 426Z", RED) + times(7, (i) => `<ellipse cx="${72 + i * 36}" cy="${430 + (i > 3 ? 6 - i : i) * 6}" rx="19" ry="10" fill="none" stroke="#ffd76a" stroke-width="7"/>`).join("") + path(heart(180, 456, 24), "#ff5f8a", OUT),
  },
  { // 塔：いなずまと、とび出すひつじ
    bg: ["#9fa8d8", "#ffd9a0"], look: { eyes: "wide", legs: "run" }, place: "translate(150 218) scale(.56) rotate(16 180 180)",
    back: path("M50 480L70 190H190L210 480Z", "#b5a48f", OUT) + [[92, 250], [150, 300], [100, 360]].map(([x, y]) => rect(x, y, 22, 32, "#ffb52e", 10, OUT)).join("") + at(136, 160, 1, path("M-70 26L-56-24-30 0 0-34 30 0 56-24 70 26Z", GOLD, OUT), -16),
    front: bolt(236, 128, 1.5) + [[40, 160], [226, 236], [28, 300]].map(([x, y]) => rect(x, y, 18, 14, "#8f7f6c", 3, `transform="rotate(20 ${x} ${y})"`)).join(""),
  },
  { // 星：大きな星と7つの小さな星、泉
    bg: ["#a9b8ff", "#d2f4ee"], look: { eyes: "happy" }, place: "translate(54 178) scale(.7)",
    back: path(star5(180, 136, 44), "#ffe45e", OUT) + stars([[60, 110, 13], [112, 176, 11], [300, 110, 13], [250, 180, 11], [40, 206, 10], [322, 208, 10], [96, 84, 8]], "#fff6b8"),
    front: path("M-10 440Q90 412 180 430T370 432V570H-10Z", "#6fc4e8") + line("M40 466H110M200 456H280M120 490H190", "#fff", 5) + at(288, 392, 1.2, cup("#ff9ec9"), 40),
  },
  { // 月：かすむ月と、くねる道
    bg: ["#9d9be6", "#cfc4f5"], look: { eyes: "wide", wool: ["#23205a", "#4a4494", "#8f86cf"] }, place: "translate(54 196) scale(.66)",
    back: raysFrom(180, 140, 64, 82, full(14), "#fff3b0", 6) + circle(180, 140, 54, "#fff3b0") + circle(162, 126, 9, "#f0dc84") + circle(200, 152, 12, "#f0dc84") + rect(18, 220, 40, 210, "#6f68b8", 5, OUT) + rect(302, 220, 40, 210, "#6f68b8", 5, OUT) + rect(12, 206, 52, 18, "#6f68b8", 4, OUT) + rect(296, 206, 52, 18, "#6f68b8", 4, OUT),
    front: ground("#6aa08f", 418) + path("M150 570Q260 500 190 460Q150 436 186 404H200Q184 436 222 462Q290 512 230 570Z", "#f2dfae") + `<g fill="#fff" opacity=".7"><rect class="s-float" x="20" y="250" width="110" height="14" rx="7"/><rect class="s-float" style="animation-delay:-1.4s" x="236" y="280" width="100" height="14" rx="7"/></g>`,
  },
  { // 太陽：ひまわりと大きな太陽
    bg: ["#8fd8ff", "#fff1a0"], look: { eyes: "happy", wool: ["#ff8a3c", "#ffb52e", "#ffe45e"] }, place: "translate(54 184) scale(.7)",
    back: sun(180, 140, 56, "#ffc021") + at(180, 140, 1, line("M-20-6q6-8 12 0M8-6q6-8 12 0M-12 12Q0 24 12 12", INK, 4)),
    front: ground("#7cc576", 430) + [[44, 380], [318, 384]].map(([x, y]) => line(`M${x} ${y + 80}V${y}`, "#3f9b46", 7) + full(12).map((a) => `<ellipse cx="${x + 26}" cy="${y}" rx="12" ry="7" fill="#ffc021" transform="rotate(${Math.round((a * 180) / Math.PI)} ${x} ${y})"/>`).join("") + circle(x, y, 18, "#8a5a34")).join(""),
  },
  { // 審判：雲から鳴るラッパ
    bg: ["#c5e6ff", "#ffe6cf"], look: { eyes: "wide" }, place: "translate(54 196) scale(.7)",
    back: `<g fill="#fff">${puffs(262, 112, 70, 26, 10, 22)}</g>` + path("M236 118L128 178 112 152 230 104Z", GOLD, OUT) + `<ellipse cx="118" cy="166" rx="14" ry="26" fill="#ffe9a6" ${OUT} transform="rotate(-30 118 166)"/>` + rect(178, 142, 44, 44, "#fff", 3, OUT) + path(star5(200, 164, 14), RED) + line("M88 196L66 212M80 170L52 174M96 214L84 236", "#ff8a3c", 6, 'class="s-twinkle"'),
    front: ground("#9cc7e8", 438) + rect(96, 424, 168, 34, "#b98a5e", 8, OUT),
  },
  { // 世界：月桂の輪の中で
    bg: ["#c3f0d8", "#ffe6a8"], look: { eyes: "happy", inside: stars([[110, 110, 11], [180, 84, 13], [250, 110, 11], [90, 180, 9], [270, 180, 9]]) }, place: "translate(68 170) scale(.62)",
    back: `<ellipse cx="180" cy="282" rx="132" ry="172" fill="#fffdf0"/>` + full(30).map((a) => { const [x, y] = [180 + 132 * Math.cos(a), 282 + 172 * Math.sin(a)].map(Math.round); return `<ellipse cx="${x}" cy="${y}" rx="19" ry="10" fill="${a % 0.4 < 0.2 ? "#3f9b46" : "#6fc070"}" transform="rotate(${Math.round((a * 180) / Math.PI) + 60} ${x} ${y})"/>`; }).join("") + path("M156 108Q180 124 204 108L210 132Q180 118 150 132Z", RED) + path("M156 456Q180 440 204 456L210 432Q180 446 150 432Z", RED),
    front: stars([[34, 96, 15], [326, 96, 15], [34, 462, 15], [326, 462, 15]], "#ff8a3c"),
  },
];

export function tarotArt(no: number): string {
  const c = CARDS[no];
  const id = `tarot${no}`;
  return (
    `<defs><linearGradient id="${id}-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.bg[0]}"/><stop offset="1" stop-color="${c.bg[1]}"/></linearGradient><clipPath id="${id}-f"><rect width="360" height="560" rx="26"/></clipPath></defs>` +
    `<g clip-path="url(#${id}-f)"><rect width="360" height="560" fill="url(#${id}-bg)"/>${c.back ?? ""}<g transform="${c.place ?? "translate(54 170) scale(.7)"}">${plainSheep(id, c.look)}</g>${c.front ?? ""}</g>`
  );
}
export const tarotSky = (no: number) => CARDS[no].bg;
export const TAROT_ART_COUNT = CARDS.length;

/** カードの裏 */
export function tarotBack(): string {
  return (
    `<rect width="360" height="560" rx="26" fill="#8f7be8"/><rect x="18" y="18" width="324" height="524" rx="16" fill="none" stroke="#ffe45e" stroke-width="5"/>` +
    times(24, (i) => circle(Math.round(40 + ((i * 0.75488) % 1) * 280), Math.round(44 + ((i * 0.56984) % 1) * 472), [3, 4, 6][i % 3], "#fff", 'opacity=".8"')).join("") +
    crescent(180, 280, 96) + at(196, 292, 1.3, `<g fill="${CREAM}">${puffs(0, 0, 44, 34, 11, 16)}</g><g transform="translate(0 14)">${face("sleep")}</g>`)
  );
}

// ---- おみくじ ----

type Mood = { bg: [string, string]; look: Look; place?: string; back?: string; front?: string };
const rain = line("M40 40l-8 22M96 20l-8 22M300 30l-8 22M334 84l-8 22M20 120l-8 22M250 14l-8 22", "#3d7fd0", 5, 'class="s-float"');

/** 運勢ごとのひつじ（360×320） */
export const MOODS: Record<Rank, Mood> = {
  大吉: {
    bg: ["#ffd98a", "#ff9f8a"], look: { eyes: "happy", wool: ["#ff8a3c", "#ffc021", "#fff0a0"], onHead: crown() },
    back: raysFrom(180, 170, 150, 176, full(20), "#fff3b0", 9) + stars([[30, 60, 16], [334, 70, 16], [24, 250, 12], [340, 244, 12]], "#fff"),
  },
  吉: {
    bg: ["#ffe9a0", "#ffc9b0"], look: { eyes: "happy" },
    back: sun(306, 56, 26, "#ff9d3c"), front: [[34, 296], [70, 306], [296, 304], [330, 294]].map(([x, y], i) => flower(x, y, 8, i % 2 ? "#fff" : "#ff8fb0")).join(""),
  },
  中吉: {
    bg: ["#c9efff", "#ffe6b0"], look: { eyes: "happy", wool: ["#1f5f9e", "#5aa7d6", "#c8eefa"] },
    back: ["#ff7f7f", "#ffb95e", "#ffe45e", "#7ed08a", "#6fb0f0"].map((c, i) => `<circle cx="180" cy="230" r="${200 - i * 13}" fill="none" stroke="${c}" stroke-width="13"/>`).join(""),
  },
  小吉: {
    bg: ["#d6f2c4", "#fff3c0"], look: { eyes: "open", onHead: line("M0-42V-58", "#3f9b46", 5) + path("M0-56Q-20-76-28-60Q-16-48 0-56ZM0-56Q20-80 30-62Q16-48 0-56Z", "#5fb86a", OUT) },
    front: ground("#a6d98a", 316),
  },
  末吉: {
    bg: ["#b9c2f2", "#ffd6b8"], look: { eyes: "sleep", legs: "lie", wool: ["#2b2a78", "#8a5bb8", "#ffb08a"] }, place: "translate(0 14)",
    back: circle(180, 300, 120, "#ffc38a", 'opacity=".8"') + stars([[50, 50, 9], [300, 40, 11], [334, 110, 7]], "#fff"),
  },
  凶: {
    bg: ["#c3cbdf", "#dfe7f2"], look: { eyes: "open", wool: ["#3f4d78", "#6f80ad", "#b9c6de"] }, place: "translate(0 10)",
    back: rain, front: at(-34, 0, 1, line("M292 262V96", INK, 6) + path("M206 104Q216 28 292 28T378 104Q356 88 334 104Q314 88 292 104Q270 88 250 104Q228 88 206 104Z", "#ff8a7a", OUT)),
  },
  大凶: {
    bg: ["#a7a3cc", "#d5cfe6"], look: { eyes: "wide", legs: "lie", wool: ["#3a3558", "#6b638f", "#aea6c8"] }, place: "translate(0 22)",
    back: `<g fill="#6b6690">${puffs(180, 34, 110, 18, 12, 24)}</g>` + bolt(60, 104, 0.95) + bolt(316, 98, 0.8) + rain,
  },
};

export function omikujiSheep(rank: Rank): string {
  const m = MOODS[rank];
  return `${m.back ?? ""}<g transform="${m.place ?? ""}">${plainSheep("kuji", m.look)}</g>${m.front ?? ""}`;
}

/** くじの筒を抱えたひつじ（引く前。360×410） */
export function kujiBox(): string {
  return (
    `<g transform="translate(20 0) scale(.9)">${plainSheep("box", { eyes: "open" })}</g>` +
    `<g transform="translate(0 74)"><g class="kuji-box"><path d="M136 214H224V310H136Z" fill="#e8574a" ${OUT}/><path d="M130 204H230V222H130Z" fill="#ffe45e" ${OUT}/>${circle(180, 213, 5, INK)}${path(star5(180, 266, 22), "#fff6e6")}</g></g>`
  );
}
