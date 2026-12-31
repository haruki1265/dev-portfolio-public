import { afterEach, describe, expect, it, vi } from "vitest";
import { BROKEN_KEY, browserRequest, BROWSER_KEY } from "./browserRequest";
import { createStore, ConflictError } from "./store";
import { emptyData } from "./storage";

function memory() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m };
}

describe("公開版：ブラウザの中だけに保存する", () => {
  afterEach(() => vi.useRealTimers());

  it("前に開いてから支払日が来たサブスクを、開いたときに支出へ1回だけ入れる", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2027, 1, 10, 12));
    const kv = memory();
    const sub = {
      id: "a", name: "動画", price: 1000, currency: "JPY", cycle: "monthly", startsOn: "2027-01-31", trial: false, canceled: false,
      expense: false, considering: false, category: "", memo: "", cancelUrl: "", postedUntil: "2027-01-30",
    };
    kv.setItem(BROWSER_KEY, JSON.stringify({ version: 1, subscriptions: [sub], spendings: [] }));
    const first = await createStore(browserRequest(kv)).load();
    expect(first?.data.spendings.map((s) => s.date)).toEqual(["2027-01-31"]);
    const store = createStore(browserRequest(kv));
    const again = await store.load();
    expect(again?.data.spendings).toHaveLength(1);
    await store.save(again!.data); // 書き足したあとも、続けて保存できる
  });

  it("読めないデータは、控えを残してから空で始める", async () => {
    const kv = memory();
    kv.setItem(BROWSER_KEY, "{こわれた");
    const loaded = await createStore(browserRequest(kv)).load();
    expect(loaded?.data).toEqual(emptyData());
    expect(kv.getItem(BROKEN_KEY)).toBe("{こわれた");
  });

  it("初めは空で、保存した内容を次に読める", async () => {
    const kv = memory();
    const store = createStore(browserRequest(kv));
    const first = await store.load();
    expect(first).toEqual({ data: emptyData(), exists: false });
    const data = { ...emptyData(), subscriptions: [] };
    await store.save(data);
    expect(kv.m.has(BROWSER_KEY)).toBe(true);
    const again = await createStore(browserRequest(kv)).load();
    expect(again?.exists).toBe(true);
  });

  it("別のタブで先に変わっていたら、上書きせずに知らせる", async () => {
    const kv = memory();
    const a = createStore(browserRequest(kv));
    const b = createStore(browserRequest(kv));
    await a.load();
    await b.load();
    await a.save(emptyData());
    await expect(b.save(emptyData())).rejects.toBeInstanceOf(ConflictError);
  });
});
