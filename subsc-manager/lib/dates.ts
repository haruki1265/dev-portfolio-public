import { CYCLE_MONTHS, type Cycle } from "./types";

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 86_400_000;

/** 日付は時刻を持たない YYYY-MM-DD で扱い、UTC の日数として計算する（時差や夏時間でずれないように）。 */
function toUtc(date: string): number {
  if (!isDate(date)) throw new Error(`日付の形が正しくありません: ${date}`);
  return Date.parse(`${date}T00:00:00Z`);
}

function fromUtc(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/** 実在する日付か（2027-02-29 などは false） */
export function isDate(date: string): boolean {
  if (!DATE_RE.test(date)) return false;
  const ms = Date.parse(`${date}T00:00:00Z`);
  return !Number.isNaN(ms) && fromUtc(ms) === date;
}

/** その端末の「今日」 */
export function localToday(now: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

export function daysBetween(from: string, to: string): number {
  return (toUtc(to) - toUtc(from)) / DAY_MS;
}

export function addDays(date: string, days: number): string {
  return fromUtc(toUtc(date) + days * DAY_MS);
}

/** n か月後の同じ日。その日がない月は、月の最後の日にする。 */
export function addMonths(date: string, n: number): string {
  const [y, m, d] = date.split("-").map(Number);
  const lastDay = new Date(Date.UTC(y, m - 1 + n + 1, 0)).getUTCDate();
  return fromUtc(Date.UTC(y, m - 1 + n, Math.min(d, lastDay)));
}

/** 起点から払い方（1・3・12か月）ごとに数えて、今日以降でいちばん近い日。毎回起点から数えるので、月末がずれていかない。 */
export function nextOnOrAfter(start: string, cycle: Cycle, today: string): string {
  if (start >= today) return start;
  const step = CYCLE_MONTHS[cycle];
  const [sy, sm] = start.split("-").map(Number);
  const [ty, tm] = today.split("-").map(Number);
  const months = (ty - sy) * 12 + (tm - sm);
  let n = Math.floor(months / step) * step;
  while (addMonths(start, n) < today) n += step;
  return addMonths(start, n);
}

/** 2027-01-05 → 2027/1/5（火） */
export function formatDate(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return `${y}/${m}/${d}（${"日月火水木金土"[new Date(toUtc(date)).getUTCDay()]}）`;
}
