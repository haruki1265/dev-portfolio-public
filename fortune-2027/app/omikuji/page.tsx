import type { Metadata } from "next";
import { OmikujiGame } from "@/components/OmikujiGame";

const title = "ひつじのおみくじ";
const description = "大吉から大凶まで20種類。1日1回、ひつじが筒をふって引きます（占いは娯楽です）";
export const metadata: Metadata = { title: `${title} | 2027年の占い`, description };

export default function Page() {
  return <OmikujiGame />;
}
