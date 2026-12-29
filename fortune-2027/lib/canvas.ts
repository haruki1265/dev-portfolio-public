// 結果を画像（1080×1920。スマホの縦画面やストーリーの大きさ）にする道具。
// ブラウザの中の canvas に描くだけで、サーバーには何も送らない。

export const W = 1080;
export const H = 1920;
export const INK = "#17102b";
export const VIOLET = "#6a3fb5";

export type Painter = Awaited<ReturnType<typeof painter>>;

/** words は使う文字。書体をそのぶんだけ読みこむ（読めなくても、端末の書体で描く） */
export async function painter(colors: readonly string[], displayWords: string, bodyWords: string) {
  const css = getComputedStyle(document.body);
  const display = css.getPropertyValue("--f-display");
  const body = css.getPropertyValue("--f-body");
  await Promise.allSettled([document.fonts.load(`900 100px ${display}`, displayWords), document.fonts.load(`700 40px ${body}`, bodyWords), document.fonts.load(`400 40px ${body}`, bodyWords)]);

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext("2d")!;
  const sky = c.createLinearGradient(0, 0, 0, H);
  colors.forEach((color, i) => sky.addColorStop(i / (colors.length - 1), color));
  c.fillStyle = sky;
  c.fillRect(0, 0, W, H);

  const text = (s: string, x: number, y: number, font: string, align: CanvasTextAlign = "left", color = INK, max?: number) => {
    c.font = font;
    c.textAlign = align;
    c.fillStyle = color;
    c.fillText(s, x, y, max);
  };
  return {
    c,
    display: (size: number) => `900 ${size}px ${display}`,
    body: (size: number, weight: 400 | 700 = 700) => `${weight} ${size}px ${body}`,
    text,
    pill(x: number, y: number, w: number, h: number, r: number, color: string) {
      c.fillStyle = color;
      c.beginPath();
      c.roundRect(x, y, w, h, r);
      c.fill();
    },
    /** 幅に合わせて折り返して描き、次の行の y を返す。行の頭に「、。」などを置かない */
    wrap(s: string, x: number, y: number, max: number, lineHeight: number, font: string, align: CanvasTextAlign = "left") {
      c.font = font;
      for (const l of breakLines(s, (t) => c.measureText(t).width <= max)) {
        text(l, x, y, font, align);
        y += lineHeight;
      }
      return y;
    },
    /** SVG の中身を画像にして置く */
    async svg(inner: string, viewBox: string, x: number, y: number, w: number, h: number, flip = false) {
      const img = new Image();
      img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${viewBox}">${inner}</svg>`)}`;
      await img.decode();
      c.save();
      c.translate(x + w / 2, y + h / 2);
      if (flip) c.rotate(Math.PI);
      c.drawImage(img, -w / 2, -h / 2, w, h);
      c.restore();
    },
    async file(name: string) {
      const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/png"));
      if (!blob) throw new Error("画像を作れませんでした");
      return new File([blob], name, { type: "image/png" });
    },
  };
}

/** fits が true の間だけ1行に入れる */
export function breakLines(s: string, fits: (line: string) => boolean): string[] {
  const lines: string[] = [];
  let line = "";
  for (const ch of s) {
    if (line && !fits(line + ch) && !"、。）」・ー！？っゃゅょッャュョ".includes(ch)) {
      lines.push(line);
      line = "";
    }
    line += ch;
  }
  if (line) lines.push(line);
  return lines;
}
