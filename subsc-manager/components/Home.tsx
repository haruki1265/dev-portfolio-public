import { formatMoney } from "@/lib/billing";
import { compareWithLastMonth, monthOf, summaryOf } from "@/lib/spending";
import type { Spending } from "@/lib/types";
import MonthPicker from "./MonthPicker";

type Props = { spendings: Spending[]; month: string; today: string; onMonth: (month: string) => void };

/** その月に、何にいくら使ったか */
export default function Home({ spendings, month, today, onMonth }: Props) {
  const { total, categories, others } = summaryOf(spendings, month);
  const compared = compareWithLastMonth(spendings, month, today);
  const empty = categories.length === 0 && others.length === 0;
  const max = categories[0]?.amount ?? 0;
  return (
    <>
      <section className="month-total" aria-label="月の合計">
        <MonthPicker month={month} today={today} onMonth={onMonth} />
        <p>{month === monthOf(today) ? "今月使ったお金" : "この月に使ったお金"}</p>
        <p className="total">{formatMoney(total, "JPY")}</p>
        {others.map((o) => <p key={o.currency}>ほかに {formatMoney(o.amount, o.currency)}</p>)}
        <p className="meta">
          {compared === null
            ? "前の月の記録がないので、くらべられません。"
            : `前の月${compared.partial ? "の同じ日まで" : ""}${compared.diff === 0 ? "と同じ額" : `より ${formatMoney(Math.abs(compared.diff), "JPY")} ${compared.diff > 0 ? "多い" : "少ない"}`}`}
        </p>
      </section>

      <section className="list-section" aria-labelledby="category-title">
        <div className="list-head">
          <h2 id="category-title">何に使ったか</h2>
          {!empty && <a className="btn primary" href="#spending">＋ 支出を記録</a>}
        </div>
        {empty ? (
          <div className="empty">
            <p>この月の記録はまだありません。サブスクは、支払日が来ると自動で入ります。</p>
            <a className="btn primary" href="#spending">＋ 支出を記録</a>
          </div>
        ) : (
          <ul className="bars">
            {categories.map((c) => (
              <li key={c.category}>
                <span>{c.category}</span>
                <span className="bar" aria-hidden="true"><span style={{ width: `${(c.amount / max) * 100}%` }} /></span>
                <span className="price">{formatMoney(c.amount, "JPY")}</span>
                <span className="meta share">{Math.round((c.amount / total) * 100)}%</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
