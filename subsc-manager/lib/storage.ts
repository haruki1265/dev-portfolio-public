import { toCancelUrl } from "./cancel";
import { isDate } from "./dates";
import { CURRENCIES, CYCLES, type AppData, type Currency, type Cycle, type Subscription } from "./types";

/** 前の版が、ブラウザの localStorage に保存していたときの名前（引き継ぎに使う） */
export const STORAGE_KEY = "subsc-manager:v1";
export const MAX_PRICE = 10_000_000;

export function emptyData(): AppData {
  return { version: 1, subscriptions: [] };
}

/** 0 以上で、円は整数、ドルとユーロは小数2桁まで */
export function isValidPrice(price: number, currency: Currency): boolean {
  if (!Number.isFinite(price) || price < 0 || price > MAX_PRICE) return false;
  return Number(price.toFixed(currency === "JPY" ? 0 : 2)) === price;
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

const str = (v: unknown) => (typeof v === "string" ? v : "");

/** 料金や日付が読めない項目は、推測で埋めずに捨てる（間違った日付で知らせないため） */
function parseSubscription(v: unknown): Subscription | null {
  if (!isObject(v)) return null;
  const id = str(v.id);
  const name = str(v.name).trim();
  const startsOn = str(v.startsOn);
  const currency = CURRENCIES.find((c) => c === v.currency);
  const cycle: Cycle | undefined = CYCLES.find((c) => c.id === v.cycle)?.id;
  if (!id || !name || !isDate(startsOn) || !currency || !cycle) return null;
  if (typeof v.price !== "number" || !isValidPrice(v.price, currency)) return null;
  const expense = v.expense === true;
  return {
    id, name, price: v.price, currency, cycle, startsOn,
    trial: v.trial === true && !expense,
    canceled: v.canceled === true,
    expense,
    considering: v.considering === true,
    category: str(v.category).trim(),
    memo: str(v.memo),
    cancelUrl: toCancelUrl(str(v.cancelUrl)) ?? "",
  };
}

/** 保存データや読み込んだファイルを直す。dropped は読めずに捨てた数。全体が読めなければ例外を投げる。 */
export function parseData(text: string): { data: AppData; dropped: number } {
  const raw: unknown = JSON.parse(text);
  if (!isObject(raw) || raw.version !== 1 || !Array.isArray(raw.subscriptions)) {
    throw new Error("このアプリのデータではありません");
  }
  const byId = new Map<string, Subscription>();
  for (const v of raw.subscriptions) {
    const s = parseSubscription(v);
    if (s && !byId.has(s.id)) byId.set(s.id, s);
  }
  return {
    data: { version: 1, subscriptions: [...byId.values()] },
    dropped: raw.subscriptions.length - byId.size,
  };
}
