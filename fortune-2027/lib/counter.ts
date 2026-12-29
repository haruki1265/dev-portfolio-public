// 使われた回数を数える（サーバー側）。
// 数えるのは「何が起きたか」と「日付」だけ。生年月日・名前・IP など、人が分かる情報は受け取らないし保存しない。
// 本番（Vercel）では Upstash Redis に保存する。つなぎ先が設定されていない手元では、メモリの中で数える（再起動で消える）。

import { Redis } from "@upstash/redis";
import { jstDate } from "./date";

export const EVENTS = ["view", "fortune", "omikuji", "tarot", "share"] as const;
export type CountEvent = (typeof EVENTS)[number];
export const SHARE_METHODS = ["native", "x", "line", "copy", "image"] as const;

export type Hit = { event: CountEvent; method?: string };

/** 送られてきた中身を確かめる。決まった値以外は受け付けない */
export function parseHit(body: unknown): Hit | null {
  if (!body || typeof body !== "object") return null;
  const { event, method } = body as Record<string, unknown>;
  if (typeof event !== "string" || !(EVENTS as readonly string[]).includes(event)) return null;
  if (event === "share") {
    if (typeof method !== "string" || !(SHARE_METHODS as readonly string[]).includes(method)) return null;
    return { event, method };
  }
  return { event: event as CountEvent };
}

export function keysFor(hit: Hit, date: string): string[] {
  const keys = [`count:${hit.event}`, `count:${hit.event}:${date}`];
  if (hit.method) keys.push(`count:share:${hit.method}`);
  return keys;
}

interface Store {
  incr(keys: string[]): Promise<void>;
  get(keys: string[]): Promise<number[]>;
}

const memory = new Map<string, number>();
const memoryStore: Store = {
  async incr(keys) {
    for (const k of keys) memory.set(k, (memory.get(k) ?? 0) + 1);
  },
  async get(keys) {
    return keys.map((k) => memory.get(k) ?? 0);
  },
};

function redisStore(): Store | null {
  // Vercel の Upstash 連携は KV_REST_API_* の名前で入れることがあるので、両方を見る
  const url = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;
  if (!url || !token) return null;
  const redis = new Redis({ url, token });
  return {
    async incr(keys) {
      const p = redis.pipeline();
      for (const k of keys) p.incr(k);
      await p.exec();
    },
    async get(keys) {
      if (keys.length === 0) return [];
      const values = await redis.mget<(number | string | null)[]>(...keys);
      return values.map((v) => Number(v ?? 0));
    },
  };
}

const redis = redisStore();
export const store: Store = redis ?? memoryStore;
export const storeKind = redis ? "redis" : "memory";

export async function record(hit: Hit, now = new Date()) {
  await store.incr(keysFor(hit, jstDate(now)));
}

export type Stats = {
  store: string;
  totals: Record<CountEvent, number>;
  shareByMethod: Record<string, number>;
  daily: ({ date: string } & Record<CountEvent, number>)[];
};

/** 合計と、直近 days 日の日ごとの数 */
export async function readStats(days = 14, now = new Date()): Promise<Stats> {
  const dates = Array.from({ length: days }, (_, i) => jstDate(new Date(now.getTime() - i * 86400 * 1000)));
  const totalKeys = EVENTS.map((e) => `count:${e}`);
  const methodKeys = SHARE_METHODS.map((m) => `count:share:${m}`);
  const dailyKeys = dates.flatMap((d) => EVENTS.map((e) => `count:${e}:${d}`));
  const v = await store.get([...totalKeys, ...methodKeys, ...dailyKeys]);
  const totals = Object.fromEntries(EVENTS.map((e, i) => [e, v[i]])) as Record<CountEvent, number>;
  const shareByMethod = Object.fromEntries(SHARE_METHODS.map((m, i) => [m, v[totalKeys.length + i]]));
  const base = totalKeys.length + methodKeys.length;
  const daily = dates.map((date, di) => {
    const o = base + di * EVENTS.length;
    return { date, ...(Object.fromEntries(EVENTS.map((e, i) => [e, v[o + i]])) as Record<CountEvent, number>) };
  });
  return { store: storeKind, totals, shareByMethod, daily };
}
