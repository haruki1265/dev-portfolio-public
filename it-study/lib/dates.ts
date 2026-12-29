// 日付は時刻を使わず、年月日（YYYY-MM-DD）だけで計算する。時差や夏時間でずれないように、計算は UTC の 0 時でそろえる。

const DAY = 86_400_000;

function toMs(date: string): number {
  return Date.parse(`${date}T00:00:00.000Z`);
}

export function isDate(v: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const ms = toMs(v);
  return !Number.isNaN(ms) && new Date(ms).toISOString().slice(0, 10) === v;
}

export function addDays(date: string, days: number): string {
  return new Date(toMs(date) + days * DAY).toISOString().slice(0, 10);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((toMs(to) - toMs(from)) / DAY);
}

/** 使っている端末の「今日」。 */
export function localToday(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}
