import type { Company, Deadline } from "./types";

/** 「近い」とみなす日数。今日を 0 として、この日数以内なら近い締切。 */
export const SOON_DAYS = 3;

export type DeadlineStatus = "overdue" | "today" | "soon" | "later" | "done";

export type DeadlineItem = {
  company: Company;
  deadline: Deadline;
  daysLeft: number;
  status: DeadlineStatus;
};

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** YYYY-MM-DD を「1970-01-01 からの日数」にする。時刻や時差の影響を受けないよう、日付だけで数える。 */
export function dayNumber(date: string): number {
  const m = DATE_RE.exec(date);
  if (!m) throw new Error(`日付の形が正しくありません: ${date}`);
  return Math.floor(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / 86_400_000);
}

/** その端末の「今日」を YYYY-MM-DD で返す。 */
export function localToday(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function statusOf(deadline: Deadline, today: string): { daysLeft: number; status: DeadlineStatus } {
  const daysLeft = dayNumber(deadline.date) - dayNumber(today);
  if (deadline.done) return { daysLeft, status: "done" };
  if (daysLeft < 0) return { daysLeft, status: "overdue" };
  if (daysLeft === 0) return { daysLeft, status: "today" };
  if (daysLeft <= SOON_DAYS) return { daysLeft, status: "soon" };
  return { daysLeft, status: "later" };
}

/**
 * すべての会社の締切を1列に並べる。
 * 未完了を日付の近い順に（期限切れが先頭）、完了したものは最後に。
 * 選考が「終了」の会社の締切は、もう対応しないので除く。
 */
export function collectDeadlines(companies: Company[], today: string): DeadlineItem[] {
  const items: DeadlineItem[] = [];
  for (const company of companies) {
    if (company.stage === "closed") continue;
    for (const deadline of company.deadlines) {
      items.push({ company, deadline, ...statusOf(deadline, today) });
    }
  }
  return items.sort((a, b) => {
    const ad = a.status === "done" ? 1 : 0;
    const bd = b.status === "done" ? 1 : 0;
    return ad - bd || a.daysLeft - b.daysLeft;
  });
}

/** 1社の中で、まだ終わっていない締切のうち、いちばん近いもの（期限切れを含む）。なければ undefined。 */
export function nextOpenDeadline(company: Company, today: string): DeadlineItem | undefined {
  return company.deadlines
    .filter((d) => !d.done)
    .map((deadline) => ({ company, deadline, ...statusOf(deadline, today) }))
    .sort((a, b) => a.daysLeft - b.daysLeft)[0];
}

/** 「あと3日」「今日」「2日過ぎた」のような表示用の言葉 */
export function daysLabel(item: Pick<DeadlineItem, "daysLeft" | "status">): string {
  if (item.status === "done") return "完了";
  if (item.daysLeft === 0) return "今日";
  if (item.daysLeft < 0) return `${-item.daysLeft}日過ぎた`;
  return `あと${item.daysLeft}日`;
}
