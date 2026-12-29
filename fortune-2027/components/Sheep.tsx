import type { Zodiac } from "@/lib/astro";
import { peekingSheep, sheepScene } from "@/lib/sheep";

// SVG の中身は lib/sheep.ts の決まった部品だけで作る。利用者が入れた文字は入らないので、そのまま差し込んでよい。

export function SheepScene({ words, zodiac }: { words: [string, string]; zodiac: Zodiac }) {
  return (
    <svg className="sheep" viewBox="0 0 360 320" role="img" aria-label={`毛の中に${zodiac}が光る、「${words.join("×")}」のひつじ`}
      dangerouslySetInnerHTML={{ __html: sheepScene(words[0], words[1], zodiac) }} />
  );
}

const PEEK = { __html: peekingSheep() };

export function PeekingSheep() {
  return <svg className="peek" viewBox="28 46 304 200" aria-hidden="true" dangerouslySetInnerHTML={PEEK} />;
}
