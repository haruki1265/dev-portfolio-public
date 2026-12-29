import { fieldsOf } from "./cards";
import { addDays, daysBetween } from "./dates";
import type { Card, Grade, Review } from "./types";

/** 「できた」を続けたときの、次の復習までの日数。最後まで行ったら 60 日ごと。 */
export const INTERVALS = [3, 7, 14, 30, 60] as const;
/** 1回の復習で出す枚数。続けやすいように少なくする。 */
export const SESSION_SIZE = 5;

export type Schedule = {
  step: number; // 間隔が何段目まで進んだか（0〜INTERVALS.length）
  due: string | null; // 次の復習日。まだ復習していなければ null
};

/** 1枚のカードの復習記録から、次の復習日を計算する。 */
export function scheduleOf(reviews: Review[]): Schedule {
  const sorted = [...reviews].sort((a, b) => a.date.localeCompare(b.date) || a.at.localeCompare(b.at));
  let step = 0;
  let due: string | null = null;
  for (const r of sorted) {
    if (r.grade === "good") {
      // 予定日より前の「できた」は、覚えていて当たり前なので間隔をのばさない
      if (due !== null && r.date < due) continue;
      step = Math.min(step + 1, INTERVALS.length);
      due = addDays(r.date, INTERVALS[step - 1]);
    } else {
      step = r.grade === "fuzzy" ? Math.max(step - 1, 0) : 0;
      due = addDays(r.date, 1);
    }
  }
  return { step, due };
}

/** 全カードの予定をまとめて計算する。 */
export function scheduleAll(cards: Card[], reviews: Review[]): Map<string, Schedule> {
  const byCard = new Map<string, Review[]>();
  for (const r of reviews) {
    const list = byCard.get(r.cardId);
    if (list) list.push(r);
    else byCard.set(r.cardId, [r]);
  }
  return new Map(cards.map((c) => [c.id, scheduleOf(byCard.get(c.id) ?? [])]));
}

const isDue = (s: Schedule, today: string) => s.due === null || s.due <= today;

type SessionOptions = {
  today: string;
  field?: string; // 指定しなければ全分野
  limit?: number;
  ahead?: boolean; // true なら、予定日がまだのカードを先取りで出す
};

/** 復習に出すカードを選ぶ。予定日の古い順、そのあとに新しいカード。 */
export function pickSession(cards: Card[], reviews: Review[], opts: SessionOptions): Card[] {
  const { today, field, limit = SESSION_SIZE, ahead = false } = opts;
  const schedules = scheduleAll(cards, reviews);
  const doneToday = new Set(reviews.filter((r) => r.date === today).map((r) => r.cardId));
  const dueKey = (c: Card) => schedules.get(c.id)!.due ?? "9999-12-31"; // 新しいカードは最後
  return cards
    .filter((c) => field === undefined || c.field === field)
    .filter((c) => (ahead ? !isDue(schedules.get(c.id)!, today) && !doneToday.has(c.id) : isDue(schedules.get(c.id)!, today)))
    .sort((a, b) => dueKey(a).localeCompare(dueKey(b)))
    .slice(0, limit);
}

export function countDue(cards: Card[], reviews: Review[], today: string): number {
  return pickSession(cards, reviews, { today, limit: Infinity }).length;
}

/** 今日までの days 日間の、日ごとの復習回数（古い順。0回の日も入れる）。 */
export function recentDays(reviews: Review[], today: string, days: number): { date: string; count: number }[] {
  return Array.from({ length: days }, (_, i) => {
    const date = addDays(today, i - days + 1);
    return { date, count: reviews.filter((r) => r.date === date).length };
  });
}

/** 今日からの、日ごとに出る枚数。遅れた分と新しいカードは今日に入れる。 */
export function upcomingDays(cards: Card[], reviews: Review[], today: string, days: number): { date: string; count: number }[] {
  const dues = [...scheduleAll(cards, reviews).values()].map((s) => (isDue(s, today) ? today : s.due));
  return Array.from({ length: days }, (_, i) => {
    const date = addDays(today, i);
    return { date, count: dues.filter((d) => d === date).length };
  });
}

/** カードごとの、いちばん新しい復習の記録。 */
export function latestReviews(reviews: Review[]): Map<string, Review> {
  const latest = new Map<string, Review>();
  for (const r of reviews) {
    const prev = latest.get(r.cardId);
    if (!prev || prev.date < r.date || (prev.date === r.date && prev.at < r.at)) latest.set(r.cardId, r);
  }
  return latest;
}

/** 分野ごとの枚数と、最後の結果が「できた」の枚数。 */
export function fieldStats(cards: Card[], reviews: Review[]): { field: string; good: number; total: number }[] {
  const latest = latestReviews(reviews);
  return fieldsOf(cards).map((field) => {
    const own = cards.filter((c) => c.field === field);
    return { field, good: own.filter((c) => latest.get(c.id)?.grade === "good").length, total: own.length };
  });
}

/** 今日この評価を付けたら、次に出るのは何日後か。reviews は1枚のカードの記録。 */
export function daysUntilNext(reviews: Review[], grade: Grade, today: string): number {
  const trial: Review = { id: "", cardId: "", date: today, at: "9999", grade, answer: "" }; // at は「今日のいちばん最後」の意味
  return daysBetween(today, scheduleOf([...reviews, trial]).due!);
}
