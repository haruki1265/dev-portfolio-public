import type { Metadata } from "next";
import { TarotGame } from "@/components/TarotGame";

const title = "ひつじのタロット";
const description = "知りたいことを思いうかべて、1枚引くだけ。大アルカナ22枚をひつじの絵で（占いは娯楽です）";
export const metadata: Metadata = { title: `${title} | 2027年の占い`, description };

export default function Page() {
  return <TarotGame />;
}
