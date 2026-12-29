import type { Loaded } from "./fileData";
import type { AppData } from "./types";

/** 別の窓で先に変わっていて、保存しなかった。current は読み直した内容 */
export class ConflictError extends Error {
  constructor(readonly current: AppData | null) {
    super("ほかの窓で変わっていました");
  }
}

export type Store = ReturnType<typeof createStore>;

/** 画面からデータを読み書きする。順番が入れ替わらないよう、1つずつ送る。 */
export function createStore(request: typeof fetch) {
  let rev = "";
  let queue: Promise<unknown> = Promise.resolve();
  /** 保存を頼まれた回数。読んでいる間に増えたら、読んだ内容は古い */
  let saves = 0;
  /** ぶつかった回数。ぶつかる前に頼まれた保存は、古い内容をもとにしているので送らない */
  let conflicts = 0;

  function enqueue<T>(job: () => Promise<T>): Promise<T> {
    const result = queue.then(job);
    queue = result.catch(() => {});
    return result;
  }

  return {
    /** 読んでいる間に保存を頼まれたら、その内容を優先して null を返す */
    load: () =>
      enqueue(async () => {
        const before = saves;
        const res = await request("/api/data", { cache: "no-store" });
        if (!res.ok) throw new Error(`読み込みに失敗しました（${res.status}）`);
        const loaded = (await res.json()) as Loaded;
        if (before !== saves) return null;
        rev = loaded.rev;
        return { data: loaded.data, exists: loaded.exists };
      }),
    save(data: AppData): Promise<void> {
      saves++;
      const basis = conflicts;
      return enqueue(async () => {
        if (basis !== conflicts) throw new ConflictError(null);
        const res = await request("/api/data", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ data, rev }),
        });
        if (res.status === 409) {
          const current = (await res.json()) as Loaded;
          conflicts++;
          rev = current.rev;
          throw new ConflictError(current.data);
        }
        if (!res.ok) throw new Error(`保存に失敗しました（${res.status}）`);
        rev = ((await res.json()) as { rev: string }).rev;
      });
    },
  };
}
