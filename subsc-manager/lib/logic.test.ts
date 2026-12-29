import { describe, expect, it } from "vitest";
import { addDays, addMonths, daysBetween, isDate, localToday, nextOnOrAfter } from "./dates";
import { focusOf, formatMoney, selectedTotals, stateOf, sortByNext, totalsOf } from "./billing";
import { isValidPrice, parseData } from "./storage";
import type { Subscription } from "./types";

function sub(p: Partial<Subscription> = {}): Subscription {
  return {
    id: "a", name: "見本の動画", price: 1000, currency: "JPY", cycle: "monthly",
    startsOn: "2027-01-10", trial: false, canceled: false, expense: false, considering: false, category: "動画", memo: "", cancelUrl: "", postedUntil: "", ...p,
  };
}

describe("日付", () => {
  it("実在する日付だけを受け付ける", () => {
    expect(isDate("2028-02-29")).toBe(true);
    for (const d of ["2027-02-29", "2027-04-31", "2027-13-01", "2027-1-1", ""]) expect(isDate(d)).toBe(false);
  });
  it("月と年をまたいで日数を数える", () => {
    expect(daysBetween("2026-12-24", "2027-01-01")).toBe(8);
    expect(daysBetween("2028-02-28", "2028-03-01")).toBe(2);
    expect(addDays("2027-01-01", -1)).toBe("2026-12-31");
  });
  it("端末の今日を年月日で返す", () => {
    expect(localToday(new Date(2027, 0, 5, 0, 1))).toBe("2027-01-05");
    expect(localToday(new Date(2027, 0, 5, 23, 59))).toBe("2027-01-05");
  });
  it("月末は、その月の最後の日に合わせる", () => {
    expect(addMonths("2027-01-31", 1)).toBe("2027-02-28");
    expect(addMonths("2028-01-31", 1)).toBe("2028-02-29");
    expect(addMonths("2027-01-31", 3)).toBe("2027-04-30");
    expect(addMonths("2027-11-30", 3)).toBe("2028-02-29");
  });
});

describe("次の支払日", () => {
  it("まだ来ていない日と当日は、そのまま返す", () => {
    expect(nextOnOrAfter("2027-01-10", "monthly", "2026-12-24")).toBe("2027-01-10");
    expect(nextOnOrAfter("2027-01-10", "monthly", "2027-01-10")).toBe("2027-01-10");
  });
  it("過ぎたら次の月へ進む", () => {
    expect(nextOnOrAfter("2027-01-10", "monthly", "2027-01-11")).toBe("2027-02-10");
    expect(nextOnOrAfter("2026-12-10", "monthly", "2026-12-24")).toBe("2027-01-10");
  });
  it("31日払いは、2月のあと31日に戻る", () => {
    expect(nextOnOrAfter("2027-01-31", "monthly", "2027-02-01")).toBe("2027-02-28");
    expect(nextOnOrAfter("2027-01-31", "monthly", "2027-03-01")).toBe("2027-03-31");
  });
  it("年払いは1年ずつ進み、2月29日はうるう年だけ29日になる", () => {
    expect(nextOnOrAfter("2025-06-01", "yearly", "2027-06-02")).toBe("2028-06-01");
    expect(nextOnOrAfter("2028-02-29", "yearly", "2028-03-01")).toBe("2029-02-28");
    expect(nextOnOrAfter("2028-02-29", "yearly", "2031-03-01")).toBe("2032-02-29");
  });
  it("3か月払いは3か月ずつ進み、月末にも合わせる", () => {
    expect(nextOnOrAfter("2027-02-20", "quarterly", "2027-02-20")).toBe("2027-02-20");
    expect(nextOnOrAfter("2027-02-20", "quarterly", "2027-02-21")).toBe("2027-05-20");
    expect(nextOnOrAfter("2026-11-30", "quarterly", "2026-12-24")).toBe("2027-02-28");
    expect(nextOnOrAfter("2026-11-30", "quarterly", "2027-03-01")).toBe("2027-05-30");
  });
  it("どの日から数えても、今日以降でいちばん近い支払日になる", () => {
    for (const start of ["2024-01-31", "2024-02-29", "2024-08-30"]) {
      const all = Array.from({ length: 60 }, (_, i) => addMonths(start, i));
      for (let i = 0; i < 1500; i++) {
        const today = addDays(start, i);
        expect(nextOnOrAfter(start, "monthly", today)).toBe(all.find((d) => d >= today));
      }
    }
  });
});

describe("状態", () => {
  it("有料になる日の当日までは無料期間として扱う", () => {
    const t = sub({ trial: true });
    expect(stateOf(t, "2027-01-01")).toMatchObject({ kind: "trial", daysLeft: 9, soon: false });
    expect(stateOf(t, "2027-01-03")).toMatchObject({ kind: "trial", daysLeft: 7, soon: true });
    expect(stateOf(t, "2027-01-10")).toMatchObject({ kind: "trial", daysLeft: 0 });
  });
  it("無料期間を過ぎたら有料になり、30日間は切り替わったことを知らせる", () => {
    const t = sub({ trial: true });
    expect(stateOf(t, "2027-01-11")).toMatchObject({ kind: "paid", nextDate: "2027-02-10", justStarted: true });
    expect(stateOf(t, "2027-02-10").justStarted).toBe(false);
  });
  it("近い順に並べ、同じ日なら無料期間を先に出し、解約済みは入れない", () => {
    const list = [
      sub({ id: "late", startsOn: "2027-03-01" }),
      sub({ id: "paid" }),
      sub({ id: "trial", trial: true }),
      sub({ id: "gone", canceled: true }),
      sub({ id: "rolled", startsOn: "2026-11-26" }),
    ];
    expect(sortByNext(list, "2026-12-24").map((i) => i.sub.id)).toEqual(["rolled", "trial", "paid", "late"]);
  });
});

describe("いちばん大きく出す1件", () => {
  const today = "2026-12-24";
  const pick = (...list: Subscription[]) => focusOf(sortByNext(list, today))?.sub.id;
  const paid = sub({ id: "paid", startsOn: "2026-12-26" });
  it("30日以内に終わる無料期間を、先に来る更新より優先する", () => {
    expect(pick(paid, sub({ id: "trial", trial: true, startsOn: "2027-01-23" }))).toBe("trial");
  });
  it("まだ先の無料期間より、次の更新を出す", () => {
    expect(pick(paid, sub({ id: "trial", trial: true, startsOn: "2027-01-24" }))).toBe("paid");
    expect(pick(sub({ id: "trial", trial: true, startsOn: "2027-12-24" }))).toBe("trial");
    expect(pick()).toBeUndefined();
  });
});

describe("合計", () => {
  const today = "2026-12-24";
  it("年払いを月にならし、通貨は混ぜない", () => {
    const t = totalsOf([sub(), sub({ price: 6000, cycle: "yearly" }), sub({ price: 9.99, currency: "USD" })], today);
    expect(t.now).toEqual([
      { currency: "JPY", monthly: 1500, yearly: 18000 },
      { currency: "USD", monthly: 9.99, yearly: 119.88 },
    ]);
  });
  it("端数は足し終わってから1回だけ丸める", () => {
    const y = sub({ price: 1000, cycle: "yearly" }); // 1か月 83.33…円
    expect(totalsOf([y, y, y], today).now).toEqual([{ currency: "JPY", monthly: 250, yearly: 3000 }]);
    const u = sub({ price: 0.1, currency: "USD" });
    expect(totalsOf([u, u, u], today).now[0].monthly).toBe(0.3);
  });
  it("3か月払いは年4回として数える", () => {
    expect(totalsOf([sub({ price: 8000, cycle: "quarterly" })], today).now).toEqual([
      { currency: "JPY", monthly: 2667, yearly: 32000 },
    ]);
  });
  it("無料期間中は今の合計に入れず、無料が終わったあとの合計にだけ入れる", () => {
    const t = totalsOf([sub(), sub({ price: 500, trial: true }), sub({ price: 9000, canceled: true })], today);
    expect(t.now).toEqual([{ currency: "JPY", monthly: 1000, yearly: 12000 }]);
    expect(t.afterTrials).toEqual([{ currency: "JPY", monthly: 1500, yearly: 18000 }]);
  });
  it("検討中は、全部契約した場合の合計にだけ入れる", () => {
    const t = totalsOf([sub(), sub({ price: 500, trial: true }), sub({ price: 2000, considering: true })], today);
    expect([t.now, t.afterTrials, t.withConsidering].map((x) => x[0].monthly)).toEqual([1000, 1500, 3500]);
    expect(sortByNext([sub({ considering: true })], today)).toEqual([]);
  });
  it("定期の出費は合計に入れ、内訳でも分かるようにする", () => {
    const t = totalsOf([sub(), sub({ price: 4500, expense: true }), sub({ price: 9000, expense: true, canceled: true })], today);
    expect(t.now[0].monthly).toBe(5500);
    expect(t.expenses[0].monthly).toBe(4500);
  });
  it("選んだものだけを足し、解約済みや消えたものは数えない", () => {
    const list = [
      sub({ id: "a" }),
      sub({ id: "b", price: 500, trial: true }),
      sub({ id: "c", price: 6000, cycle: "yearly", considering: true }),
      sub({ id: "d", price: 9000, canceled: true }),
      sub({ id: "e", price: 7000 }),
    ];
    const r = selectedTotals(list, ["a", "b", "c", "d", "gone"]);
    expect(r.picked.map((s) => s.id)).toEqual(["a", "b", "c"]);
    expect(r.totals).toEqual([{ currency: "JPY", monthly: 2000, yearly: 24000 }]);
    expect(selectedTotals(list, [])).toEqual({ picked: [], totals: [] });
  });
  it("空なら空", () => expect(totalsOf([], today)).toEqual({ now: [], expenses: [], afterTrials: [], withConsidering: [] }));
  it("金額の表示", () => {
    expect(formatMoney(1500, "JPY")).toMatch(/1,500$/);
    expect(formatMoney(9.9, "USD")).toBe("$9.90");
  });
});

describe("保存と読み込み", () => {
  const data = { version: 1 as const, subscriptions: [sub()], spendings: [] };

  it("検討中と定期の出費も戻り、前の版のデータではどちらも「いいえ」になる", () => {
    const list = [sub({ id: "c", considering: true }), sub({ id: "e", expense: true }), sub({ id: "ce", expense: true, considering: true })];
    expect(parseData(JSON.stringify({ version: 1, subscriptions: list })).data.subscriptions).toEqual(list);
    const old: Partial<Subscription> = sub();
    delete old.considering;
    delete old.expense;
    expect(parseData(JSON.stringify({ version: 1, subscriptions: [old] })).data).toEqual(data);
  });
  it("別のアプリのファイルや壊れたファイルは断る", () => {
    expect(() => parseData("{")).toThrow();
    expect(() => parseData('{"version":1,"companies":[]}')).toThrow();
  });
  it("壊れた項目だけを捨て、数を返す", () => {
    const bad = [sub({ startsOn: "2027-02-30" }), sub({ price: -1 }), { ...sub(), currency: "XXX" }, { ...sub(), cycle: "x" }, null];
    const r = parseData(JSON.stringify({ version: 1, subscriptions: [sub(), ...bad] }));
    expect(r.data).toEqual(data);
    expect(r.dropped).toBe(5);
  });
  it("同じ番号の項目が2つあれば1つにする", () => {
    expect(parseData(JSON.stringify({ version: 1, subscriptions: [sub(), sub()] })).data.subscriptions).toHaveLength(1);
  });
  it("料金の形を確かめる", () => {
    expect(isValidPrice(980, "JPY")).toBe(true);
    expect(isValidPrice(0, "JPY")).toBe(true);
    expect(isValidPrice(9.99, "USD")).toBe(true);
    expect(isValidPrice(980.5, "JPY")).toBe(false);
    expect(isValidPrice(9.999, "USD")).toBe(false);
    expect(isValidPrice(NaN, "JPY")).toBe(false);
    expect(isValidPrice(-1, "JPY")).toBe(false);
  });
});
