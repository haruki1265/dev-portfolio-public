import { daysBetween } from "@/lib/dates";
import { fieldStats, latestReviews, pickSession, recentDays, SESSION_SIZE, upcomingDays } from "@/lib/schedule";
import type { AppData, Card } from "@/lib/types";
import Bars, { shortDate, weekday } from "./Bars";
import GradeMark from "./GradeMark";

type Props = {
  data: AppData;
  cards: Card[]; // 選んでいる分野のカード
  fieldLabel: string; // 選んでいる分野の名前。全部なら空
  today: string;
  onStart: (ahead: boolean) => void;
};

function agoLabel(date: string | undefined, today: string): string {
  if (!date) return "はじめて";
  const days = daysBetween(date, today);
  return days <= 0 ? "今日" : days === 1 ? "昨日" : `${days}日前`;
}

export default function Today({ data, cards, fieldLabel, today, onStart }: Props) {
  const due = pickSession(cards, data.reviews, { today, limit: Infinity });
  const next = due.slice(0, SESSION_SIZE);
  const canGoAhead = due.length === 0 && pickSession(cards, data.reviews, { today, ahead: true }).length > 0;
  const latest = latestReviews(data.reviews);
  const studied = recentDays(data.reviews, today, 7).filter((d) => d.count > 0).length;

  return (
    <div className="stack">
      <header className="head">
        <div>
          <p className="hint">{shortDate(today)}（{weekday(today)}）{fieldLabel && ` ・ ${fieldLabel}`}</p>
          <h1>今日の復習</h1>
        </div>
        {next.length > 0 ? (
          <button className="btn primary big-btn" onClick={() => onStart(false)}>{next.length}枚を始める</button>
        ) : canGoAhead ? (
          <button className="btn big-btn" onClick={() => onStart(true)}>先取りで復習する</button>
        ) : null}
      </header>

      <section className="panel">
        {next.length === 0 ? (
          <p className="empty">{cards.length === 0 ? "カードがまだありません。「カード」から1枚作ってみてください。" : "今日の分は終わりです。"}</p>
        ) : (
          <table className="list">
            <thead>
              <tr><th scope="col">用語</th><th scope="col">分野</th><th scope="col">前回の結果</th><th scope="col">前回</th></tr>
            </thead>
            <tbody>
              {next.map((c) => (
                <tr key={c.id}>
                  <th scope="row">{c.term}</th>
                  <td className="muted">{c.field}</td>
                  <td><GradeMark grade={latest.get(c.id)?.grade} /></td>
                  <td className="muted">{agoLabel(latest.get(c.id)?.date, today)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {due.length > next.length && <p className="more">ほかに{due.length - next.length}枚あります。1回は{SESSION_SIZE}枚までです。</p>}
      </section>

      <div className="pair">
        <div className="stack">
          <section className="panel pad">
            <h2>これからの予定（枚）</h2>
            <Bars days={upcomingDays(cards, data.reviews, today, 7)} today={today} withWeekday />
          </section>
          <dl className="facts">
            <div><dt>この7日で復習した日</dt><dd>{studied}<span>日</span></dd></div>
            <div><dt>自分の言葉で書けたカード</dt><dd>{data.cards.filter((c) => c.myExplanation).length}<span>/ {data.cards.length}枚</span></dd></div>
          </dl>
        </div>
        <section className="panel pad">
          <h2>分野ごとの「できた」</h2>
          <ul className="meters">
            {fieldStats(data.cards, data.reviews).map((f) => (
              <li key={f.field}>
                <span>{f.field}</span>
                <span className="meter" aria-hidden="true"><span style={{ width: `${(f.good / f.total) * 100}%` }} /></span>
                <span className="muted">{f.good}/{f.total}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
