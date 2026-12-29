import { recentDays } from "@/lib/schedule";
import type { AppData } from "@/lib/types";
import Bars, { shortDate } from "./Bars";
import GradeMark from "./GradeMark";

const DAYS = 14;
const SHOWN = 30;

export default function History({ data, today }: { data: AppData; today: string }) {
  const days = recentDays(data.reviews, today, DAYS);
  const terms = new Map(data.cards.map((c) => [c.id, c.term]));
  const latest = [...data.reviews].sort((a, b) => b.at.localeCompare(a.at)).slice(0, SHOWN);

  return (
    <div className="stack">
      <header className="head">
        <div>
          <p className="hint">この2週間で{days.filter((d) => d.count > 0).length}日・{days.reduce((n, d) => n + d.count, 0)}枚</p>
          <h1>記録</h1>
        </div>
      </header>
      <section className="panel pad">
        <h2>日ごとの復習（枚）</h2>
        <Bars days={days} today={today} />
      </section>
      <section className="panel">
        <h2 className="panel-title">最近の復習</h2>
        {latest.length === 0 && <p className="empty">まだ記録がありません。復習すると、ここに残ります。</p>}
        <ul className="log">
          {latest.map((r) => (
            <li key={r.id}>
              <span className="muted">{shortDate(r.date)}</span>
              <div>
                <strong>{terms.get(r.cardId)}</strong>
                {r.answer && <p className="pre">{r.answer}</p>}
              </div>
              <GradeMark grade={r.grade} />
            </li>
          ))}
        </ul>
        {data.reviews.length > SHOWN && <p className="more">新しい{SHOWN}件を出しています（全部で{data.reviews.length}件。書き出しには全部入ります）。</p>}
      </section>
    </div>
  );
}
