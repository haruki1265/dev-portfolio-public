import { describe, expect, it } from "vitest";
import { addDays, daysBetween, isDate, localToday } from "./dates";
import { countDue, daysUntilNext, fieldStats, latestReviews, pickSession, recentDays, scheduleOf, upcomingDays } from "./schedule";
import type { Card, Grade, Review } from "./types";

let n = 0;
function review(date: string, grade: Grade, cardId = "a"): Review {
  n += 1;
  return { id: `r${n}`, cardId, date, at: `${date}T00:00:${String(n % 60).padStart(2, "0")}.000Z`, grade, answer: "" };
}
function card(id: string, field = "OS"): Card {
  return { id, term: id, field, problem: "", solution: "", mechanism: "", usage: "", myExplanation: "", reference: "", createdAt: "", updatedAt: "" };
}

describe("日付", () => {
  it("月・年・うるう日をまたいで足せる", () => {
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(daysBetween("2026-12-31", "2027-01-01")).toBe(1);
  });
  it("端末の日付を使う（UTC の日付ではない）", () => {
    expect(localToday(new Date(2026, 11, 24, 0, 30))).toBe("2026-12-24");
  });
  it("存在しない日付をはじく", () => {
    expect(isDate("2026-12-24")).toBe(true);
    expect(isDate("2026-02-31")).toBe(false);
    expect(isDate("2026/12/24")).toBe(false);
  });
});

describe("次の復習日", () => {
  it("まだ復習していないカードは「新しい」", () => {
    expect(scheduleOf([])).toEqual({ step: 0, due: null });
  });
  it("予定日に「できた」を続けると 3→7→14→30→60→60 日とのびる", () => {
    const reviews: Review[] = [];
    let day = "2026-01-01";
    for (const gap of [3, 7, 14, 30, 60, 60]) {
      reviews.push(review(day, "good"));
      const { due } = scheduleOf(reviews);
      expect(due).toBe(addDays(day, gap));
      day = due!;
    }
  });
  it("「あやしい」は翌日に出し、間隔は1段だけ戻す", () => {
    const base = [review("2026-01-01", "good"), review("2026-01-04", "good")]; // 2段目
    const fuzzy = [...base, review("2026-01-11", "fuzzy")];
    expect(scheduleOf(fuzzy)).toEqual({ step: 1, due: "2026-01-12" });
    expect(scheduleOf([...fuzzy, review("2026-01-12", "good")]).due).toBe("2026-01-19"); // 7日後
  });
  it("「できない」は翌日に出し、間隔を最初に戻す", () => {
    const bad = [review("2026-01-01", "good"), review("2026-01-04", "good"), review("2026-01-11", "bad")];
    expect(scheduleOf(bad)).toEqual({ step: 0, due: "2026-01-12" });
  });
  it("予定日より前の「できた」では間隔をのばさない（同じ日に何回やっても同じ）", () => {
    const once = [review("2026-01-01", "good")];
    expect(scheduleOf([...once, review("2026-01-01", "good"), review("2026-01-02", "good")])).toEqual(scheduleOf(once));
  });
  it("予定日より前でも、忘れていたら早く出す", () => {
    expect(scheduleOf([review("2026-01-01", "good"), review("2026-01-02", "bad")]).due).toBe("2026-01-03");
  });
  it("遅れて「できた」ときは、やった日から数える", () => {
    expect(scheduleOf([review("2026-01-01", "good"), review("2026-01-20", "good")]).due).toBe("2026-01-27");
  });
  it("記録の並びがばらばらでも結果は同じ", () => {
    const r = [review("2026-01-01", "good"), review("2026-01-04", "bad"), review("2026-01-05", "good")];
    expect(scheduleOf([r[2], r[0], r[1]])).toEqual(scheduleOf(r));
  });
});

describe("今日出すカード", () => {
  const cards = [card("new"), card("late"), card("today", "DB"), card("future")];
  const reviews = [
    review("2026-01-01", "bad", "late"), // 1/2 の予定
    review("2026-01-09", "bad", "today"), // 1/10 の予定
    review("2026-01-09", "good", "future"), // 1/12 の予定
  ];
  const today = "2026-01-10";

  it("遅れている順に出し、新しいカードはその後。予定がまだのカードは出さない", () => {
    expect(pickSession(cards, reviews, { today }).map((c) => c.id)).toEqual(["late", "today", "new"]);
    expect(countDue(cards, reviews, today)).toBe(3);
  });
  it("枚数の上限と分野で絞れる", () => {
    expect(pickSession(cards, reviews, { today, limit: 1 }).map((c) => c.id)).toEqual(["late"]);
    expect(pickSession(cards, reviews, { today, field: "DB" }).map((c) => c.id)).toEqual(["today"]);
  });
  it("先取りでは、今日の分を除いて予定日の近い順に出す", () => {
    expect(pickSession(cards, reviews, { today, ahead: true }).map((c) => c.id)).toEqual(["future"]);
  });
  it("先取りでは、今日もうやったカードを出さない", () => {
    const done = [review(today, "good", "x"), review("2026-01-09", "good", "y")];
    expect(pickSession([card("x"), card("y")], done, { today, ahead: true }).map((c) => c.id)).toEqual(["y"]);
  });
  it("最近の日ごとの回数を、0回の日も含めて古い順に出す", () => {
    expect(recentDays(reviews, "2026-01-10", 3)).toEqual([
      { date: "2026-01-08", count: 0 },
      { date: "2026-01-09", count: 2 },
      { date: "2026-01-10", count: 0 },
    ]);
  });
});

describe("今日の画面に出す数", () => {
  const cards = [card("new"), card("late"), card("b", "DB"), card("c", "DB")];
  const reviews = [
    review("2026-01-01", "bad", "late"), // 1/2 の予定（遅れている）
    review("2026-01-05", "bad", "b"),
    review("2026-01-09", "good", "b"), // 1/12 の予定
    review("2026-01-10", "fuzzy", "c"), // 1/11 の予定
  ];
  const today = "2026-01-10";

  it("これからの枚数：遅れた分と新しいカードは今日に入れる", () => {
    expect(upcomingDays(cards, reviews, today, 4)).toEqual([
      { date: "2026-01-10", count: 2 },
      { date: "2026-01-11", count: 1 },
      { date: "2026-01-12", count: 1 },
      { date: "2026-01-13", count: 0 },
    ]);
  });
  it("カードごとに、いちばん新しい結果を出す", () => {
    const latest = latestReviews([reviews[2], reviews[1]]);
    expect(latest.get("b")?.grade).toBe("good");
    expect(latest.has("new")).toBe(false);
  });
  it("分野ごとに、最後の結果が「できた」の枚数を数える", () => {
    expect(fieldStats(cards, reviews)).toEqual([
      { field: "OS", good: 0, total: 2 },
      { field: "DB", good: 1, total: 2 },
    ]);
  });
  it("評価を付ける前に、次に出るまでの日数が分かる", () => {
    const one = [review("2026-01-01", "good", "x")]; // 1/4 の予定
    expect(daysUntilNext(one, "good", "2026-01-04")).toBe(7);
    expect(daysUntilNext(one, "bad", "2026-01-04")).toBe(1);
    expect(daysUntilNext(one, "good", "2026-01-02")).toBe(2); // 先取りでは予定日のまま
    expect(daysUntilNext([], "good", "2026-01-04")).toBe(3);
  });
});
