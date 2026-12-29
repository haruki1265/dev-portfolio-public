import { VIOLET, W, painter } from "./canvas";
import { type Omikuji, ITEMS, kanjiNo } from "./omikuji";
import { MOODS, omikujiSheep } from "./scenes";

/** おみくじを画像にする */
export async function omikujiFile(o: Omikuji): Promise<File> {
  const head = `ひつじのおみくじ　第${kanjiNo(o.no)}番`;
  const site = "2027年の占い（占いは娯楽です）";
  const p = await painter(MOODS[o.rank].bg, o.rank + o.title + o.verse.join(""), head + site + ITEMS.map((k) => k + o.items[k]).join("") + o.step + "今日の一歩");
  p.pill(50, 50, 980, 1820, 56, "#fffdf6");
  p.text(head, W / 2, 140, p.body(38), "center");
  p.text(o.rank, W / 2, 330, p.display(180), "center");
  p.pill(150, 380, 780, 500, 44, MOODS[o.rank].bg[1]);
  await p.svg(omikujiSheep(o.rank), "0 0 360 320", 258, 388, 554, 492);
  p.text(o.title, W / 2, 970, p.display(56), "center", VIOLET);
  o.verse.forEach((v, i) => p.text(v, 330 + i * 60, 1056 + i * 74, p.display(54)));
  ITEMS.forEach((k, i) => {
    p.text(k, 120, 1320 + i * 64, p.body(34), "left", VIOLET);
    p.text(o.items[k], 320, 1320 + i * 64, p.body(38, 400), "left", undefined, 640);
  });
  p.pill(100, 1682, 880, 104, 32, "#ffe45e");
  p.text("今日の一歩", 136, 1746, p.body(32));
  p.text(o.step, 326, 1746, p.body(34), "left", undefined, 626);
  p.text(site, W / 2, 1838, p.body(28, 400), "center");
  return p.file("hitsuji-omikuji.png");
}
