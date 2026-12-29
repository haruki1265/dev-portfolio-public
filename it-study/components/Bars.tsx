const WEEKDAYS = "日月火水木金土";

export function shortDate(date: string): string {
  const [, m, d] = date.split("-").map(Number);
  return `${m}/${d}`;
}

export function weekday(date: string): string {
  return WEEKDAYS[new Date(`${date}T00:00:00.000Z`).getUTCDay()];
}

type Props = { days: { date: string; count: number }[]; today: string; withWeekday?: boolean };

/** 日ごとの枚数の棒。今日だけ強調の色にする。 */
export default function Bars({ days, today, withWeekday = false }: Props) {
  const max = Math.max(1, ...days.map((d) => d.count));
  return (
    <ol className={`bars ${days.length > 7 ? "many" : ""}`}>
      {days.map((d) => (
        <li key={d.date} className={d.date === today ? "now" : ""} aria-label={`${shortDate(d.date)}（${weekday(d.date)}）${d.count}枚`}>
          <span className="bar-n">{d.count || ""}</span>
          <span className="bar" style={{ height: `${(d.count / max) * 96}px` }} />
          <span className="bar-d">{shortDate(d.date)}{withWeekday && <><br />{weekday(d.date)}</>}</span>
        </li>
      ))}
    </ol>
  );
}
