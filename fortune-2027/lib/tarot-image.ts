import { VIOLET, W, painter } from "./canvas";
import { tarotArt, tarotSky } from "./scenes";
import { type Drawn, TAROT, sideName, sideOf } from "./tarot";

/** 引いたカードを画像にする */
export async function tarotFile(d: Drawn): Promise<File> {
  const card = TAROT[d.no];
  const side = sideOf(d);
  const site = "ひつじのタロット（占いは娯楽です）";
  const p = await painter(tarotSky(d.no), card.name + card.roman, site + sideName(d) + side.keys.join("・") + side.text + side.love + side.work + card.step + "恋愛仕事・勉強今日の一歩");
  p.pill(50, 50, 980, 1820, 56, "#fffdf6");
  p.pill(274, 96, 532, 812, 44, "#17102b");
  await p.svg(tarotArt(d.no), "0 0 360 560", 284, 106, 512, 792, d.reversed);
  p.text(`${card.roman}　${card.name}`, W / 2, 1010, p.display(76), "center", undefined, 880);
  p.text(`${sideName(d)}　${side.keys.join("・")}`, W / 2, 1080, p.body(38), "center", VIOLET);
  p.wrap(side.text, 110, 1166, 860, 60, p.body(38, 400));
  [["恋愛", side.love], ["仕事・勉強", side.work]].forEach(([k, v], i) => {
    p.text(k, 110, 1450 + i * 116, p.body(30), "left", VIOLET);
    p.text(v, 110, 1500 + i * 116, p.body(36, 400), "left", undefined, 860);
  });
  p.pill(100, 1668, 880, 110, 32, "#ffe45e");
  p.text("今日の一歩", 136, 1735, p.body(32));
  p.text(card.step, 326, 1735, p.body(34), "left", undefined, 626);
  p.text(site, W / 2, 1834, p.body(28, 400), "center");
  return p.file("hitsuji-tarot.png");
}
