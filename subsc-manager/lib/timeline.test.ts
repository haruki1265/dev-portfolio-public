import { describe, expect, it } from "vitest";
import { sortByNext } from "./billing";
import { addDays } from "./dates";
import { AXIS_DAYS, LABEL_DAYS, timelineOf } from "./timeline";
import type { Subscription } from "./types";

const today = "2026-12-24";

/** 今日から数えた日数だけを指定して、架空の契約を並べる */
function line(...days: number[]) {
  const subs = days.map((d, i): Subscription => ({
    id: String(i), name: `見本${i}`, price: 1000, currency: "JPY", cycle: "yearly",
    startsOn: addDays(today, d), trial: false, canceled: false, expense: false, considering: false, category: "", memo: "", cancelUrl: "", postedUntil: "",
  }));
  return timelineOf(sortByNext(subs, today), today);
}
const daysOf = (t: ReturnType<typeof timelineOf>) => t.groups.map((g) => g.map((i) => i.state.daysLeft));

describe("時間の線", () => {
  it("近い支払いは1つの札にまとめ、離れたものは分ける", () => {
    expect(daysOf(line(0, 18, 18, 19, 58))).toEqual([[0], [18, 18, 19], [58]]);
  });
  it("まとめる幅は札の最初の日から数える（続けて並んでも、つながり続けない）", () => {
    expect(daysOf(line(0, 5, 8, 9, 17, 18))).toEqual([[0, 5, 8], [9, 17], [18]]);
  });
  it("60日目までを線に載せ、その先は件数だけ数える", () => {
    const t = line(60, 61, 200);
    expect(daysOf(t)).toEqual([[60]]);
    expect(t.later).toBe(2);
  });
  it("毎日支払いがあっても、同じ側の札は重ならず、右にはみ出さない", () => {
    const firsts = daysOf(line(...Array.from({ length: 61 }, (_, d) => d))).map((g) => g[0]);
    firsts.slice(2).forEach((d, i) => expect(d - firsts[i]).toBeGreaterThan(LABEL_DAYS));
    expect(firsts.at(-1)! + LABEL_DAYS).toBeLessThanOrEqual(AXIS_DAYS);
  });
  it("月の始まりに目印を置く。支払いの点と重なるときは出さない", () => {
    expect(line(18).ticks).toEqual([{ day: 0, label: "今日" }, { day: 8, label: "1月" }, { day: 39, label: "2月" }]);
    expect(line(0, 9).ticks).toEqual([{ day: 39, label: "2月" }]);
  });
  it("何もなければ空", () => {
    expect(line()).toMatchObject({ groups: [], later: 0 });
  });
});
