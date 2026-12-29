import { addDays, addMonths, nextOnOrAfter } from "./dates";
import { CURRENCIES, type AppData, type Currency, type SpendCategory, type Spending, type Subscription } from "./types";

/** 定期の出費の分類と、支出の種類の対応 */
const EXPENSE_CATEGORY: Record<string, SpendCategory> = { 美容: "服と美容", 健康: "健康", 学習: "勉強" };

function spendingOf(s: Subscription, date: string): Spending {
  return {
    // 日付ごとに決まった id にして、2つの端末で同時に入れても二重にならないようにする
    id: `${s.id}:${date}`,
    date, amount: s.price, currency: s.currency,
    category: s.expense ? (EXPENSE_CATEGORY[s.category] ?? "その他") : "サブスク",
    memo: s.name,
    auto: true,
  };
}

/**
 * 支払日が来たサブスクと定期の出費を、支出に入れる。変わるものがなければ、同じ data をそのまま返す。
 * 登録してあるのは「次の更新日」だけなので、初めてのときは過去にさかのぼらず、今日の分から始める。
 */
export function postDue(data: AppData, today: string): AppData {
  const known = new Set(data.spendings.map((s) => s.id));
  const added: Spending[] = [];
  let changed = false;
  const subscriptions = data.subscriptions.map((s) => {
    let posted = "";
    // 解約済みと検討中は、どこまで入れたかを忘れる（戻したときに、止めていた間の分を入れないため）
    if (!s.canceled && !s.considering) {
      posted = s.postedUntil || addDays(today, -1);
      for (;;) {
        const date = nextOnOrAfter(s.startsOn, s.cycle, addDays(posted, 1));
        if (date > today) break;
        posted = date;
        const spending = spendingOf(s, date);
        if (s.price > 0 && !known.has(spending.id)) added.push(spending);
      }
    }
    if (posted === s.postedUntil) return s;
    changed = true;
    return { ...s, postedUntil: posted };
  });
  return changed ? { ...data, subscriptions, spendings: [...data.spendings, ...added] } : data;
}

/** 日付（YYYY-MM-DD）の月（YYYY-MM） */
export const monthOf = (date: string) => date.slice(0, 7);
export const shiftMonth = (month: string, n: number) => monthOf(addMonths(`${month}-01`, n));
export const inMonth = (spendings: Spending[], month: string) => spendings.filter((s) => monthOf(s.date) === month);

function sumOf(spendings: Spending[], currency: Currency): number {
  // ドルとユーロは1セントを単位にして足す（小数の足し算の誤差を避ける）
  const unit = currency === "JPY" ? 1 : 100;
  return spendings.filter((s) => s.currency === currency).reduce((n, s) => n + Math.round(s.amount * unit), 0) / unit;
}

export type Summary = {
  /** 円の合計 */
  total: number;
  /** 円の種類ごとの額。多い順 */
  categories: { category: SpendCategory; amount: number }[];
  /** 円以外の合計。換算しないで別に出す */
  others: { currency: Currency; amount: number }[];
};

export function summaryOf(spendings: Spending[], month: string): Summary {
  const list = inMonth(spendings, month);
  const yen = list.filter((s) => s.currency === "JPY");
  return {
    total: sumOf(yen, "JPY"),
    categories: [...new Set(yen.map((s) => s.category))]
      .map((category) => ({ category, amount: sumOf(yen.filter((s) => s.category === category), "JPY") }))
      .sort((a, b) => b.amount - a.amount),
    others: CURRENCIES.filter((c) => c !== "JPY" && list.some((s) => s.currency === c)).map((currency) => ({ currency, amount: sumOf(list, currency) })),
  };
}

/** 前の月との差（円）。今月はまだ途中なので、前の月も同じ日までの分とくらべる。前の月の記録がなければ null */
export function compareWithLastMonth(spendings: Spending[], month: string, today: string): { diff: number; partial: boolean } | null {
  const last = inMonth(spendings, shiftMonth(month, -1));
  if (!last.some((s) => s.currency === "JPY")) return null;
  const partial = month === monthOf(today);
  const upTo = (list: Spending[]) => (partial ? list.filter((s) => s.date.slice(8) <= today.slice(8)) : list);
  return { diff: sumOf(upTo(inMonth(spendings, month)), "JPY") - sumOf(upTo(last), "JPY"), partial };
}
