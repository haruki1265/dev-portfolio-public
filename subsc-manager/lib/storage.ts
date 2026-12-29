import { toCancelUrl } from "./cancel";
import { isDate } from "./dates";
import { CURRENCIES, CYCLES, SPEND_CATEGORIES, type AppData, type Currency, type Cycle, type Spending, type Subscription } from "./types";

/** 前の版が、ブラウザの localStorage に保存していたときの名前（引き継ぎに使う） */
export const STORAGE_KEY = "subsc-manager:v1";
export const MAX_PRICE = 10_000_000;

export function emptyData(): AppData {
  return { version: 1, subscriptions: [], spendings: [] };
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
    postedUntil: isDate(str(v.postedUntil)) ? str(v.postedUntil) : "",
  };
}

function parseSpending(v: unknown): Spending | null {
  if (!isObject(v)) return null;
  const id = str(v.id);
  const date = str(v.date);
  const currency = CURRENCIES.find((c) => c === v.currency);
  const category = SPEND_CATEGORIES.find((c) => c === v.category);
  if (!id || !isDate(date) || !currency || !category) return null;
  if (typeof v.amount !== "number" || v.amount === 0 || !isValidPrice(v.amount, currency)) return null;
  return { id, date, amount: v.amount, currency, category, memo: str(v.memo).trim(), auto: v.auto === true };
}

/** 読めないものと、id が重なるものを捨てる */
function parseList<T extends { id: string }>(list: unknown[], parse: (v: unknown) => T | null): T[] {
  const byId = new Map<string, T>();
  for (const v of list) {
    const item = parse(v);
    if (item && !byId.has(item.id)) byId.set(item.id, item);
  }
  return [...byId.values()];
}

/** 保存データや読み込んだファイルを直す。dropped は読めずに捨てた数。全体が読めなければ例外を投げる。 */
export function parseData(text: string): { data: AppData; dropped: number } {
  const raw: unknown = JSON.parse(text);
  if (!isObject(raw) || raw.version !== 1 || !Array.isArray(raw.subscriptions)) {
    throw new Error("このアプリのデータではありません");
  }
  // 支出を足す前の版のデータには spendings がない
  const rawSpendings = raw.spendings ?? [];
  if (!Array.isArray(rawSpendings)) throw new Error("このアプリのデータではありません");
  const subscriptions = parseList(raw.subscriptions, parseSubscription);
  const spendings = parseList(rawSpendings, parseSpending);
  return {
    data: { version: 1, subscriptions, spendings },
    dropped: raw.subscriptions.length + rawSpendings.length - subscriptions.length - spendings.length,
  };
}
