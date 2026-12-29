import { describe, expect, it } from "vitest";
import { ALL_FIELDS, fieldsOf, filterCards } from "./cards";
import { SAMPLE_CARDS } from "./samples";
import { BROKEN_KEY_PREFIX, createLocalStore, mergeData, parseData, STORAGE_KEY } from "./storage";
import type { AppData, Card, Review } from "./types";

function card(over: Partial<Card>): Card {
  return {
    id: "a", term: "TCP", field: "ネットワーク", problem: "", solution: "", mechanism: "", usage: "",
    myExplanation: "", reference: "", createdAt: "2026-12-01T00:00:00.000Z", updatedAt: "2026-12-01T00:00:00.000Z", ...over,
  };
}
const review: Review = { id: "r1", cardId: "a", date: "2026-12-24", at: "2026-12-24T01:00:00.000Z", grade: "good", answer: "説明" };
const data = (cards: Card[], reviews: Review[] = []): AppData => ({ version: 1, cards, reviews });

function fakeStorage(init: Record<string, string> = {}) {
  const m = new Map(Object.entries(init));
  return { map: m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
}

describe("読み込み", () => {
  it("書き出したものを読むと元に戻る", () => {
    const d = data([card({ myExplanation: "自分の説明" })], [review]);
    expect(parseData(JSON.stringify(d))).toEqual(d);
  });
  it("このアプリのデータでなければ断る", () => {
    for (const text of ["{", "[]", '{"version":2,"cards":[]}', '{"version":1,"companies":[]}']) {
      expect(() => parseData(text)).toThrow();
    }
  });
  it("用語だけのカードも読める（id は付け、足りない欄は空にする）", () => {
    const [c] = parseData('{"version":1,"cards":[{"term":" DNS "}]}').cards;
    expect(c.term).toBe("DNS");
    expect(c.id).not.toBe("");
    expect(c.field).toBe("");
  });
  it("壊れたカードや記録だけを捨て、残りは読む", () => {
    const raw = { version: 1, cards: [card({}), null, { id: "b" }, card({})], reviews: [
      review, { ...review, id: "r2", grade: "perfect" }, { ...review, id: "r3", date: "2026-02-31" }, { ...review, id: "r4", at: "x" },
      { ...review, id: "r5", cardId: "いない" },
    ] };
    const d = parseData(JSON.stringify(raw));
    expect(d.cards).toHaveLength(1);
    expect(d.reviews.map((r) => r.id)).toEqual(["r1"]);
  });
});

describe("いまのデータに足す", () => {
  it("同じファイルを2回読んでも増えない", () => {
    const d = data([card({})], [review]);
    expect(mergeData(d, d)).toEqual({ data: d, added: 0, updated: 0, reviews: 0 });
  });
  it("別の端末のカードと記録が合わさる", () => {
    const r2 = { ...review, id: "r2", cardId: "b" };
    const m = mergeData(data([card({})], [review]), data([card({ id: "b", term: "DNS" })], [r2]));
    expect(m.data.cards.map((c) => c.id)).toEqual(["a", "b"]);
    expect(m.data.reviews.map((r) => r.id)).toEqual(["r1", "r2"]);
    expect([m.added, m.reviews]).toEqual([1, 1]);
  });
  it("同じカードは新しいほうを残す", () => {
    const old = card({ problem: "古い" });
    const fresh = card({ problem: "新しい", updatedAt: "2026-12-02T00:00:00.000Z" });
    expect(mergeData(data([old]), data([fresh])).data.cards[0].problem).toBe("新しい");
    expect(mergeData(data([fresh]), data([old])).data.cards[0].problem).toBe("新しい");
  });
  it("「自分の言葉での説明」は、空の欄で消されない", () => {
    const mine = card({ myExplanation: "自分の説明" });
    const fresh = card({ problem: "新しい", updatedAt: "2026-12-02T00:00:00.000Z" });
    const c = mergeData(data([mine]), data([fresh])).data.cards[0];
    expect([c.problem, c.myExplanation]).toEqual(["新しい", "自分の説明"]);
  });
  it("id が違っても、用語と分野が同じなら二重に入れず、記録は今のカードに付ける", () => {
    const m = mergeData(data([card({})]), data([card({ id: "z" })], [{ ...review, cardId: "z" }]));
    expect(m.data.cards).toHaveLength(1);
    expect(m.data.reviews[0].cardId).toBe("a");
  });
});

describe("ブラウザへの保存", () => {
  it("初めて開いたら見本のカードを入れる。全部消したあとは戻さない", () => {
    const s = fakeStorage();
    const store = createLocalStore(s);
    expect(store.load().data.cards).toEqual(SAMPLE_CARDS);
    store.save(data([]));
    expect(store.load()).toEqual({ data: data([]), recovered: false });
  });
  it("読めないデータは控えを残してから空で始める", () => {
    const s = fakeStorage({ [STORAGE_KEY]: "壊れた" });
    expect(createLocalStore(s).load()).toEqual({ data: data([]), recovered: true });
    const key = [...s.map.keys()].find((k) => k.startsWith(BROKEN_KEY_PREFIX));
    expect(s.map.get(key!)).toBe("壊れた");
  });
});

describe("一覧の検索と絞り込み", () => {
  const cards = [card({}), card({ id: "b", term: "ＲＡＧ", field: "AI", solution: "資料を検索して渡す" })];
  it("全角・半角、大文字・小文字を気にせず、本文も探す", () => {
    expect(filterCards(cards, "rag", ALL_FIELDS).map((c) => c.id)).toEqual(["b"]);
    expect(filterCards(cards, "検索 資料", ALL_FIELDS).map((c) => c.id)).toEqual(["b"]);
  });
  it("分野と検索を合わせて絞る", () => {
    expect(filterCards(cards, "rag", "ネットワーク")).toEqual([]);
    expect(fieldsOf(cards)).toEqual(["ネットワーク", "AI"]);
  });
});

describe("見本のカード", () => {
  it("10枚あり、説明と出典が埋まり、「自分の言葉」は空", () => {
    expect(SAMPLE_CARDS).toHaveLength(10);
    expect(new Set(SAMPLE_CARDS.map((c) => c.id)).size).toBe(10);
    for (const c of SAMPLE_CARDS) {
      for (const k of ["term", "field", "problem", "solution", "mechanism", "usage", "reference"] as const) expect(c[k], `${c.term} ${k}`).not.toBe("");
      expect(c.myExplanation).toBe("");
    }
  });
});
