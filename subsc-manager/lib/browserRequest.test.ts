import { describe, expect, it } from "vitest";
import { browserRequest, BROWSER_KEY } from "./browserRequest";
import { createStore, ConflictError } from "./store";
import { emptyData } from "./storage";

function memory() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m };
}

describe("公開版：ブラウザの中だけに保存する", () => {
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
