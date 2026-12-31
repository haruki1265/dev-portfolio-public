import { localToday } from "./dates";
import { createHash } from "./hash";
import { postDue } from "./spending";
import { emptyData, parseData } from "./storage";

/** 公開版（Vercel）で、データをこのブラウザの中だけに保存するときの名前 */
export const BROWSER_KEY = "subsc-manager:browser:v1";
/** 読めなかったデータの控え */
export const BROKEN_KEY = `${BROWSER_KEY}:broken`;

type KV = Pick<Storage, "getItem" | "setItem">;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

/**
 * /api/data と同じ返事を、ブラウザの保存場所（localStorage）で返す。
 * 公開版ではサーバーにデータを置かないので、createStore にこれを渡す。
 */
export function browserRequest(kv: KV): typeof fetch {
  const read = () => {
    const text = kv.getItem(BROWSER_KEY);
    if (text === null) return { data: emptyData(), rev: "", exists: false };
    let data = emptyData();
    try {
      data = parseData(text).data;
    } catch {
      // 読めないときは、次の保存で消えないように控えてから、空で始める
      kv.setItem(BROKEN_KEY, text);
    }
    return { data, rev: createHash(text), exists: true };
  };

  return (async (_url: RequestInfo | URL, init?: RequestInit) => {
    if (!init?.method || init.method === "GET") {
      const loaded = read();
      // サーバー版と同じく、前に開いてから支払日が来たものを、支出に入れてから返す
      const data = postDue(loaded.data, localToday());
      if (data === loaded.data) return json(loaded);
      const text = JSON.stringify(data);
      kv.setItem(BROWSER_KEY, text);
      return json({ data, rev: createHash(text), exists: true });
    }
    if (init.method === "PUT") {
      const { data, rev } = JSON.parse(String(init.body)) as { data: unknown; rev: string };
      const current = read();
      // 別のタブで先に変わっていたら、サーバー版と同じく 409 で知らせる
      if (current.rev !== rev) return json(current, 409);
      const text = JSON.stringify(data);
      kv.setItem(BROWSER_KEY, text);
      return json({ rev: createHash(text) });
    }
    return json({ error: "method" }, 405);
  }) as typeof fetch;
}
