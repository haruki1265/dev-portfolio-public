// アプリで扱うデータの形（書き出す JSON も同じ形）。変えるときは version を上げ、README の説明も直す。

export type Card = {
  id: string;
  term: string; // 用語
  field: string; // 分野（例：ネットワーク）。自由に足せる
  problem: string; // 課題：何に困っていたか
  solution: string; // 解決策：どう解いたか
  mechanism: string; // 仕組み：どう動くか
  usage: string; // 使われ方：どこで使われるか
  myExplanation: string; // 自分の言葉での説明
  reference: string; // 出典（URL や本の名前）
  createdAt: string; // ISO
  updatedAt: string; // ISO
};

export const GRADES = [
  { id: "good", label: "できた" },
  { id: "fuzzy", label: "あやしい" },
  { id: "bad", label: "できない" },
] as const;

export type Grade = (typeof GRADES)[number]["id"];

/** 復習1回分の記録。次の復習日は保存せず、この記録から毎回計算する。 */
export type Review = {
  id: string;
  cardId: string;
  date: string; // 復習した日（YYYY-MM-DD、使っている端末の日付）
  at: string; // 復習した時刻（ISO）。同じ日の中の順番に使う
  grade: Grade;
  answer: string; // そのとき書いた説明（空でもよい）
};

export type AppData = {
  version: 1;
  cards: Card[];
  reviews: Review[];
};
