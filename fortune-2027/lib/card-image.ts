// 2027年の運勢の結果カードを画像にする。

import { VIOLET, W, INK, painter } from "./canvas";
import type { Fortune } from "./fortune";
import { POSES, sheepScene } from "./sheep";

export async function cardFile(f: Fortune): Promise<File> {
  const who = `${f.nickname ? `${f.nickname}さん` : "あなた"}の2027年は`;
  const tags = [f.zodiac, `運命数 ${f.lifePath}`, f.star];
  const lucky = [["ラッキーカラー", f.lucky.color], ["ラッキーアイテム", f.lucky.item], ["動きやすい月", f.lucky.months]];
  const site = "2027年の占い（占いは娯楽です）";
  const all = [who, ...tags, ...lucky.flat(), ...f.categories.map((c) => c.label), site, "★"].join("");
  const { c, text, pill, svg, file, display, body } = await painter(POSES[f.keywords[0]].bg, `${f.keywords.join("")}×`, all);

  text(who, W / 2, 150, body(46), "center");
  await svg(sheepScene(...f.keywords, f.zodiac), "0 0 360 320", 60, 170, 960, 853);

  // 言葉（長さに合わせて1行に収める）
  const size = Math.min(150, 940 / (f.keywords.join("").length + 0.9));
  const big = display(size);
  const small = display(size * 0.65);
  c.font = big;
  const [w1, w2] = f.keywords.map((k) => c.measureText(k).width);
  const mid = size * 0.95;
  const left = (W - w1 - mid - w2) / 2;
  text(f.keywords[0], left, 1130, big);
  text("×", left + w1 + mid / 2, 1130 - size * 0.08, small, "center", VIOLET);
  text(f.keywords[1], left + w1 + mid, 1130, big);

  c.font = body(36);
  const widths = tags.map((t) => c.measureText(t).width + 56);
  let x = (W - widths.reduce((a, b) => a + b, 0) - 16 * (tags.length - 1)) / 2;
  tags.forEach((t, i) => {
    pill(x, 1180, widths[i], 64, 32, "#ffffffb8");
    text(t, x + widths[i] / 2, 1225, body(36), "center");
    x += widths[i] + 16;
  });

  pill(80, 1276, 920, 350, 48, "#ffffffc9");
  f.categories.forEach((k, i) => {
    const cx = i % 2 ? 570 : 130;
    const cy = 1335 + Math.floor(i / 2) * 108;
    text(k.label, cx, cy, body(30));
    text("★".repeat(k.score), cx, cy + 46, body(46, 400), "left", VIOLET);
    c.font = body(46, 400);
    text("★".repeat(5 - k.score), cx + c.measureText("★".repeat(k.score)).width, cy + 46, body(46, 400), "left", "#dccbea");
  });

  lucky.forEach(([k, v], i) => {
    text(k, 120, 1692 + i * 60, body(32));
    text(v, 960, 1692 + i * 60, body(40), "right", INK, 560);
  });
  text(site, W / 2, 1872, body(30, 400), "center");

  return file("2027-uranai.png");
}
