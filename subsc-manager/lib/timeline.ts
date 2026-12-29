import type { Item } from "./billing";
import { addDays } from "./dates";

/** 線に載せる日数 */
export const LINE_DAYS = 60;
/** 図の横幅が表す日数。60日目の札も右にはみ出さないよう、札1枚分の余白を足す */
export const AXIS_DAYS = 77;
/** 札1枚の横幅が表す日数 */
export const LABEL_DAYS = 17;
/** 札の最初の支払いから、この日数以内のものは同じ札にまとめる。札は上下交互なので、同じ側では2倍離れる */
const GROUP_DAYS = 8;
/** 月の目印と支払いの点が重なるとみなす日数 */
const TICK_CLEARANCE = 3;

export type Timeline = {
  /** 近い支払いをまとめた札。早い順 */
  groups: Item[][];
  ticks: { day: number; label: string }[];
  /** 線より先にある件数 */
  later: number;
};

/** items は sortByNext で並べたもの */
export function timelineOf(items: Item[], today: string): Timeline {
  const shown = items.filter((i) => i.state.daysLeft <= LINE_DAYS);
  const groups: Item[][] = [];
  for (const item of shown) {
    const last = groups.at(-1);
    if (last && item.state.daysLeft - last[0].state.daysLeft <= GROUP_DAYS) last.push(item);
    else groups.push([item]);
  }

  const ticks = [{ day: 0, label: "今日" }];
  for (let day = TICK_CLEARANCE; day <= LINE_DAYS; day++) {
    const [, month, date] = addDays(today, day).split("-").map(Number);
    if (date === 1) ticks.push({ day, label: `${month}月` });
  }
  return {
    groups,
    ticks: ticks.filter((t) => shown.every((i) => Math.abs(i.state.daysLeft - t.day) >= TICK_CLEARANCE)),
    later: items.length - shown.length,
  };
}
