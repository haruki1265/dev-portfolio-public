"use client";

import { useMemo, useState } from "react";
import { ALL_FIELDS, filterCards } from "@/lib/cards";
import { daysBetween } from "@/lib/dates";
import { latestReviews, scheduleAll } from "@/lib/schedule";
import type { AppData, Card } from "@/lib/types";
import CardBody from "./CardBody";
import GradeMark from "./GradeMark";
import Icon from "./icons";

type Props = { data: AppData; field: string; today: string; onEdit: (card: Card) => void; onAdd: () => void };

function dueLabel(due: string | null, today: string): string {
  const days = due === null ? 0 : daysBetween(today, due);
  return days <= 0 ? "今日" : days === 1 ? "明日" : `${days}日後`;
}

export default function CardList({ data, field, today, onEdit, onAdd }: Props) {
  const [query, setQuery] = useState("");
  const shown = filterCards(data.cards, query, field);
  const schedules = useMemo(() => scheduleAll(data.cards, data.reviews), [data]);
  const latest = useMemo(() => latestReviews(data.reviews), [data]);

  return (
    <div className="stack">
      <header className="head">
        <div>
          <p className="hint" role="status">{field === ALL_FIELDS ? "すべての分野" : field} ・ {shown.length}枚</p>
          <h1>カード</h1>
        </div>
        <button className="btn primary big-btn" onClick={onAdd}>カードを追加</button>
      </header>
      <input className="search" type="search" aria-label="カードを検索" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="用語や本文の言葉で探す" />
      <section className="panel">
        {shown.length === 0 ? (
          <p className="empty">{data.cards.length === 0 ? "カードがまだありません。「カードを追加」から1枚作ってみてください。" : "合うカードがありません。検索の言葉か分野を変えてみてください。"}</p>
        ) : (
          <>
            <div className="card-row labels" aria-hidden="true"><span /><span>用語</span><span>分野</span><span>前回の結果</span><span>次の復習</span></div>
            {shown.map((c) => (
              <details key={c.id} className="card">
                <summary className="card-row">
                  <Icon name="chevron" size={16} />
                  <strong>{c.term}</strong>
                  <span className="muted">{c.field}</span>
                  <GradeMark grade={latest.get(c.id)?.grade} />
                  <span className="muted">{dueLabel(schedules.get(c.id)!.due, today)}</span>
                </summary>
                <div className="card-open">
                  <div className="mine">
                    <p className="label">自分の言葉での説明</p>
                    <p className="pre">{c.myExplanation || "まだ書いていません。"}</p>
                  </div>
                  <CardBody card={c} />
                  <button className="btn" onClick={() => onEdit(c)} aria-label={`${c.term}を編集`}>編集</button>
                </div>
              </details>
            ))}
          </>
        )}
      </section>
    </div>
  );
}
