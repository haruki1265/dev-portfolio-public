import type { CSSProperties } from "react";
import { formatMoney, type Item } from "@/lib/billing";
import { AXIS_DAYS, LABEL_DAYS, LINE_DAYS, timelineOf } from "@/lib/timeline";

const percent = (days: number) => `${(days / AXIS_DAYS) * 100}%`;
/** 2027-01-05 → 1/5 */
const shortDate = (date: string) => date.split("-").slice(1).map(Number).join("/");
/** 札1枚に並べる件数。あふれた分は件数だけ出す（全部は下の一覧にある） */
const MAX_LINES = 3;

function groupTitle(group: Item[]): string {
  const first = group[0].state.daysLeft;
  const last = group[group.length - 1].state.daysLeft;
  if (first === last) return first === 0 ? "今日" : `あと${first}日`;
  return first === 0 ? `今日〜あと${last}日` : `あと${first}〜${last}日`;
}

/** 札に並べる契約。目立たせる契約は、件数があふれても必ず入れる。 */
function linesOf(group: Item[], focus: string): Item[] {
  const lines = group.slice(0, MAX_LINES);
  const focused = group.find((i) => i.sub.id === focus);
  return !focused || lines.includes(focused) ? lines : [...lines.slice(0, -1), focused];
}

/** 今日から60日の支払いを1本の線に並べる。スマホ幅では縦の線になる。focus は目立たせる契約の id。 */
export default function Timeline({ items, today, focus }: { items: Item[]; today: string; focus: string }) {
  const { groups, ticks, later } = timelineOf(items, today);
  return (
    <section className="timeline" aria-label={`今日から${LINE_DAYS}日の支払い`}>
      <div className="track" aria-hidden="true">
        <div className="track-line" style={{ width: percent(LINE_DAYS) }} />
        {ticks.map((t) => (
          <span key={t.day} className="tick" style={{ left: percent(t.day) }}>{t.label}</span>
        ))}
        {groups.flat().map((i) => (
          <span key={i.sub.id} className={`mark${i.sub.id === focus ? " focus" : ""}`} style={{ left: percent(i.state.daysLeft) }} />
        ))}
      </div>
      <ol className="stops">
        {groups.map((group, n) => {
          const day = group[0].state.daysLeft;
          const gap = n === 0 ? 0 : day - groups[n - 1][0].state.daysLeft;
          const style = { "--x": percent(day), "--w": percent(LABEL_DAYS), "--gap": `${gap}px` } as CSSProperties;
          return (
            <li
              key={group[0].sub.id}
              className={`stop ${n % 2 ? "below" : "above"}${group.some((i) => i.sub.id === focus) ? " focus" : ""}`}
              style={style}
            >
              <span className="stop-title">{groupTitle(group)}</span>
              {linesOf(group, focus).map(({ sub, state }) => (
                <span key={sub.id} className="stop-line">
                  <span className="stop-name">{shortDate(state.nextDate)} {sub.name}</span>
                  <span className="stop-price">
                    {state.kind === "trial" && "有料に "}{formatMoney(sub.price, sub.currency)}
                  </span>
                </span>
              ))}
              {group.length > MAX_LINES && <span className="meta">ほか{group.length - MAX_LINES}件</span>}
            </li>
          );
        })}
      </ol>
      {(groups.length === 0 || later > 0) && (
        <p className="meta later">
          {groups.length === 0 && `${LINE_DAYS}日以内の支払いはありません。`}
          {later > 0 && `${LINE_DAYS}日より先に${later}件（下の一覧にあります）`}
        </p>
      )}
    </section>
  );
}
