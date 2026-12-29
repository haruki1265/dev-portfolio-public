import { daysBetween, nextOnOrAfter } from "./dates";
import { CURRENCIES, CYCLE_MONTHS, type Currency, type Subscription } from "./types";

/** 「近い」とみなす日数。無料期間は、試して解約を決める時間がいるので長めにする。 */
export const TRIAL_SOON_DAYS = 7;
export const RENEWAL_SOON_DAYS = 3;
/** 無料期間の終わりを、ほかの更新より先に大きく出す日数。1年無料のようなものが居座らないようにする */
const TRIAL_FOCUS_DAYS = 30;
/** 無料から有料に切り替わったことを知らせ続ける日数 */
const JUST_STARTED_DAYS = 30;

export type BillingState = {
  /** 有料になる日の当日までは trial */
  kind: "trial" | "paid";
  /** 次にお金がかかる日 */
  nextDate: string;
  daysLeft: number;
  soon: boolean;
  /** 無料期間が終わって、最近有料に切り替わった */
  justStarted: boolean;
};

export type Item = { sub: Subscription; state: BillingState };

export function stateOf(sub: Subscription, today: string): BillingState {
  const nextDate = nextOnOrAfter(sub.startsOn, sub.cycle, today);
  const daysLeft = daysBetween(today, nextDate);
  const inTrial = sub.trial && today <= sub.startsOn;
  return {
    kind: inTrial ? "trial" : "paid",
    nextDate,
    daysLeft,
    soon: daysLeft <= (inTrial ? TRIAL_SOON_DAYS : RENEWAL_SOON_DAYS),
    justStarted: sub.trial && !inTrial && daysBetween(sub.startsOn, today) <= JUST_STARTED_DAYS,
  };
}

/** いまお金がかかっている（無料期間中も含む）もの */
const isActive = (s: Subscription) => !s.canceled && !s.considering;

/** 解約済みと検討中を除き、次にお金がかかる日の近い順に並べる。同じ日なら、まだ止められる無料期間を先に出す。 */
export function sortByNext(subs: Subscription[], today: string): Item[] {
  const rank = (i: Item) => (i.state.kind === "trial" ? 0 : 1);
  return subs
    .filter(isActive)
    .map((sub) => ({ sub, state: stateOf(sub, today) }))
    .sort((a, b) => a.state.daysLeft - b.state.daysLeft || rank(a) - rank(b));
}

/** いちばん大きく出す1件。もうすぐ終わる無料期間があればそれを、なければ次にお金がかかるものを選ぶ。items は sortByNext で並べたもの */
export function focusOf(items: Item[]): Item | undefined {
  return items.find((i) => i.state.kind === "trial" && i.state.daysLeft <= TRIAL_FOCUS_DAYS) ?? items[0];
}

export type Total = { currency: Currency; monthly: number; yearly: number };

/** 円は1円、ドルとユーロは1セントを単位にする（小数の足し算の誤差を避ける） */
const minorUnit = (c: Currency) => (c === "JPY" ? 1 : 100);

/** 1年分を最小単位の整数で足し、12で割るのは最後に1回だけにする。 */
function sum(subs: Subscription[]): Total[] {
  return CURRENCIES.flatMap((currency) => {
    const same = subs.filter((s) => s.currency === currency);
    if (same.length === 0) return [];
    const unit = minorUnit(currency);
    const year = same.reduce((n, s) => n + Math.round(s.price * unit) * (12 / CYCLE_MONTHS[s.cycle]), 0);
    return [{ currency, monthly: Math.round(year / 12) / unit, yearly: year / unit }];
  });
}

export type Totals = {
  /** いま払っている分 */
  now: Total[];
  /** now のうち、サブスクではない定期の出費 */
  expenses: Total[];
  /** 無料期間中のものを1つも解約しなかった場合 */
  afterTrials: Total[];
  /** さらに、検討中のものを全部契約した場合 */
  withConsidering: Total[];
};

/** 選んだものだけの合計。無料期間中と検討中は、お金がかかるようになったあとの額で数え、解約済みは数えない */
export function selectedTotals(subs: Subscription[], ids: string[]): { picked: Subscription[]; totals: Total[] } {
  const picked = subs.filter((s) => !s.canceled && ids.includes(s.id));
  return { picked, totals: sum(picked) };
}

/** 通貨は換算せず、別々に出す。 */
export function totalsOf(subs: Subscription[], today: string): Totals {
  const active = subs.filter(isActive);
  return {
    now: sum(active.filter((s) => stateOf(s, today).kind === "paid")),
    expenses: sum(active.filter((s) => s.expense)),
    afterTrials: sum(active),
    withConsidering: sum(subs.filter((s) => !s.canceled)),
  };
}

export function formatMoney(amount: number, currency: Currency): string {
  // 全角の「￥」は細長い数字と並べると浮くので、半角にそろえる
  return new Intl.NumberFormat("ja-JP", { style: "currency", currency }).format(amount).replace("￥", "¥");
}
