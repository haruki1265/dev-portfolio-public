export const CURRENCIES = ["JPY", "USD", "EUR"] as const;
export type Currency = (typeof CURRENCIES)[number];

export const CYCLES = [
  { id: "monthly", label: "月払い", unit: "月", months: 1 },
  { id: "quarterly", label: "3か月払い", unit: "3か月", months: 3 },
  { id: "yearly", label: "年払い", unit: "年", months: 12 },
] as const;
export type Cycle = (typeof CYCLES)[number]["id"];

/** 何か月ごとに払うか */
export const CYCLE_MONTHS = Object.fromEntries(CYCLES.map((c) => [c.id, c.months])) as Record<Cycle, number>;

export const CATEGORIES = ["動画", "音楽", "AI", "学習", "クラウド・保存", "ゲーム", "美容", "健康", "その他"];

export type Subscription = {
  id: string;
  name: string;
  /** 1回に払う額（年払いなら1年分、3か月払いなら3か月分）。円は整数、ドルとユーロは小数2桁まで */
  price: number;
  currency: Currency;
  cycle: Cycle;
  /**
   * 支払日を数える起点（YYYY-MM-DD）。無料期間つきなら「有料になる日」、そうでなければ「次の更新日」。
   * 過ぎても書き換えず、次の支払日は毎回ここから計算する（31日が28日にずれたままになるのを防ぐ）。
   */
  startsOn: string;
  /** 無料期間から始まる契約か */
  trial: boolean;
  /** 解約の手続きをしたか。したものは合計から外す */
  canceled: boolean;
  /** 美容院やコンタクトなど、サブスクではないが決まってかかるお金か */
  expense: boolean;
  /** まだ契約していないか。いまの合計と一覧には入れない（startsOn は使わない） */
  considering: boolean;
  category: string;
  memo: string;
  /** 自分で入れた解約ページの URL。空なら名前から探す（lib/cancel.ts） */
  cancelUrl: string;
  /** この日の分まで支出に入れた（lib/spending.ts）。空なら、まだ数え始めていない */
  postedUntil: string;
};

export const SPEND_CATEGORIES = ["食費", "交通", "日用品", "服と美容", "遊びと交際", "勉強", "健康", "サブスク", "その他"] as const;
export type SpendCategory = (typeof SPEND_CATEGORIES)[number];

/** 使ったお金1件 */
export type Spending = {
  id: string;
  date: string;
  amount: number;
  /** 手で入れるのは円だけ。サブスクから自動で入るものは、サブスクの通貨のまま */
  currency: Currency;
  category: SpendCategory;
  memo: string;
  /** 支払日が来て、サブスクか定期の出費から自動で入ったものか */
  auto: boolean;
};

export type AppData = { version: 1; subscriptions: Subscription[]; spendings: Spending[] };
