import { describe, expect, it } from "vitest";
import { compareWithLastMonth, postDue, summaryOf } from "./spending";
import { parseData } from "./storage";
import type { AppData, Spending, Subscription } from "./types";

const sub = (p: Partial<Subscription> = {}): Subscription => ({
  id: "a", name: "見本の動画", price: 1000, currency: "JPY", cycle: "monthly", startsOn: "2027-01-31",
  trial: false, canceled: false, expense: false, considering: false, category: "", memo: "", cancelUrl: "", postedUntil: "", ...p,
});
const data = (subs: Subscription[], spendings: Spending[] = []): AppData => ({ version: 1, subscriptions: subs, spendings });
const spend = (date: string, amount: number, p: Partial<Spending> = {}): Spending => ({
  id: `${date}-${amount}`, date, amount, currency: "JPY", category: "食費", memo: "", auto: false, ...p,
});

describe("支払日が来たものを支出に入れる", () => {
  it("初めてのときは、過ぎた分をさかのぼらず、今日の分から入れる", () => {
    expect(postDue(data([sub({ startsOn: "2026-10-05" })]), "2027-01-20").spendings).toEqual([]);
    expect(postDue(data([sub({ startsOn: "2026-10-20" })]), "2027-01-20").spendings).toMatchObject([
      { date: "2027-01-20", amount: 1000, category: "サブスク", memo: "見本の動画", auto: true },
    ]);
  });
  it("しばらく開かなくても、間の支払いを全部入れ、月末もずれない", () => {
    const first = postDue(data([sub()]), "2027-01-15");
    expect(postDue(first, "2027-04-01").spendings.map((s) => s.date)).toEqual(["2027-01-31", "2027-02-28", "2027-03-31"]);
  });
  it("何度開いても二重に入れず、消したものは戻さない", () => {
    const posted = postDue(data([sub()]), "2027-01-31");
    expect(posted.spendings).toHaveLength(1);
    expect(postDue(posted, "2027-01-31")).toBe(posted);
    expect(postDue({ ...posted, spendings: [] }, "2027-02-01").spendings).toEqual([]);
  });
  it("無料期間は、有料になった日から入れる", () => {
    const s = sub({ trial: true, postedUntil: "2026-12-01" });
    expect(postDue(data([s]), "2027-01-30").spendings).toEqual([]);
    expect(postDue(data([s]), "2027-01-31").spendings).toHaveLength(1);
  });
  it("解約済み・検討中・0円は入れず、解約していた間の分もあとから入れない", () => {
    const off = [sub({ canceled: true }), sub({ id: "b", considering: true }), sub({ id: "c", price: 0 })];
    expect(postDue(data(off), "2027-01-31").spendings).toEqual([]);
    const canceled = postDue(data([sub({ canceled: true, postedUntil: "2027-01-31" })]), "2027-02-10");
    const back = data([{ ...canceled.subscriptions[0], canceled: false }]);
    expect(postDue(back, "2027-04-10").spendings).toEqual([]);
  });
  it("解約しても、前に払った記録は残る", () => {
    const posted = postDue(data([sub()]), "2027-01-31");
    const next = postDue({ ...posted, subscriptions: [sub({ canceled: true })] }, "2027-03-31");
    expect(next.spendings).toHaveLength(1);
  });
  it("定期の出費は、分類に合う種類に入れる", () => {
    const list = ["美容", "健康", ""].map((category, i) => sub({ id: String(i), expense: true, category }));
    expect(postDue(data(list), "2027-01-31").spendings.map((s) => s.category)).toEqual(["服と美容", "健康", "その他"]);
  });
});

describe("月ごとの集計", () => {
  it("その月の分だけを、多い種類から並べる", () => {
    const list = [spend("2027-01-01", 500), spend("2027-01-31", 700), spend("2027-02-01", 9000), spend("2027-01-10", 3000, { category: "交通" })];
    expect(summaryOf(list, "2027-01")).toEqual({
      total: 4200, others: [], categories: [{ category: "交通", amount: 3000 }, { category: "食費", amount: 1200 }],
    });
  });
  it("円とほかの通貨を混ぜず、小数の誤差も出さない", () => {
    const usd = (amount: number) => spend("2027-01-02", amount, { currency: "USD" });
    expect(summaryOf([spend("2027-01-01", 100), usd(0.1), usd(0.2)], "2027-01")).toMatchObject({ total: 100, others: [{ currency: "USD", amount: 0.3 }] });
  });
  it("今月は先月の同じ日まで、過ぎた月は先月の全部とくらべる", () => {
    const list = [spend("2027-01-05", 1000), spend("2027-01-31", 2000), spend("2027-02-03", 1500)];
    expect(compareWithLastMonth(list, "2027-02", "2027-02-10")).toEqual({ diff: 500, partial: true });
    expect(compareWithLastMonth(list, "2027-02", "2027-03-10")).toEqual({ diff: -1500, partial: false });
    expect(compareWithLastMonth(list, "2027-01", "2027-02-10")).toBeNull();
  });
});

describe("支出の保存データ", () => {
  it("支出がない前の版のデータも読め、支出はそのまま戻る", () => {
    expect(parseData('{"version":1,"subscriptions":[]}')).toEqual({ data: data([]), dropped: 0 });
    const list = [spend("2027-01-01", 500, { memo: "昼" }), spend("2027-01-02", 9.99, { currency: "USD", auto: true })];
    expect(parseData(JSON.stringify(data([sub()], list))).data).toEqual(data([sub()], list));
  });
  it("読めない支出は捨てて数える", () => {
    const bad = [{ date: "2027-02-30" }, { amount: 0 }, { amount: 1.5 }, { category: "知らない種類" }, { id: "" }].map((p) => ({ ...spend("2027-01-01", 1), ...p }));
    expect(parseData(JSON.stringify({ version: 1, subscriptions: [], spendings: bad }))).toMatchObject({ data: { spendings: [] }, dropped: 5 });
    expect(() => parseData('{"version":1,"subscriptions":[],"spendings":{}}')).toThrow();
  });
});
