"use client";

import { useEffect, useRef, useState } from "react";
import { formatMoney } from "@/lib/billing";
import { formatDate } from "@/lib/dates";
import { inMonth, summaryOf } from "@/lib/spending";
import type { Spending } from "@/lib/types";
import ConfirmDialog from "./ConfirmDialog";
import MonthPicker from "./MonthPicker";
import SpendingForm from "./SpendingForm";

type Props = {
  spendings: Spending[];
  month: string;
  today: string;
  onMonth: (month: string) => void;
  onSave: (s: Spending) => Promise<string>;
  onDelete: (s: Spending) => void;
};

export default function Spendings({ spendings, month, today, onMonth, onSave, onDelete }: Props) {
  const [editing, setEditing] = useState<Spending | null>(null);
  const [deleting, setDeleting] = useState<Spending | null>(null);
  // 新しい日から。同じ日の中では、あとに入れたものから
  const list = inMonth(spendings, month).reverse().sort((a, b) => b.date.localeCompare(a.date));
  const days = [...new Set(list.map((s) => s.date))];
  const { total, others } = summaryOf(spendings, month);

  return (
    <>
      <section className="list-section" aria-labelledby="record-title">
        <div className="list-head">
          <h2 id="record-title">支出を記録</h2>
          <p className="meta">登録したサブスクと定期の出費は、支払日に自動で入ります。</p>
        </div>
        <SpendingForm today={today} onSave={onSave} />
      </section>

      <section className="list-section" aria-label="月の一覧">
        <div className="list-head">
          <MonthPicker month={month} today={today} onMonth={onMonth} />
          <p>合計 <span className="price">{[formatMoney(total, "JPY"), ...others.map((o) => formatMoney(o.amount, o.currency))].join(" ＋ ")}</span></p>
        </div>
        {days.length === 0 && <p className="meta">この月の記録はまだありません。</p>}
        {days.map((day) => (
          <div key={day} className="day">
            <h3>{formatDate(day)}</h3>
            <ul>
              {list.filter((s) => s.date === day).map((s) => (
                <li key={s.id}>
                  <button className="spending" onClick={() => setEditing(s)}>
                    <span className="what">
                      <span>{s.memo || s.category}</span>
                      {(s.memo || s.auto) && <span className="meta">{[s.memo && s.category, s.auto && "自動で記録"].filter(Boolean).join("、")}</span>}
                    </span>
                    <span className="price">{formatMoney(s.amount, s.currency)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      {editing && (
        <EditDialog
          key={editing.id}
          spending={editing}
          today={today}
          onSave={async (s) => {
            const reason = await onSave(s);
            if (!reason) setEditing(null);
            return reason;
          }}
          onDelete={() => setDeleting(editing)}
          onClose={() => setEditing(null)}
        />
      )}
      {deleting && (
        <ConfirmDialog
          title={`${formatDate(deleting.date)}の「${deleting.memo || deleting.category}」を削除しますか？`}
          text="この記録は元に戻せません。"
          action="削除する"
          onConfirm={() => {
            onDelete(deleting);
            setDeleting(null);
            setEditing(null);
          }}
          onClose={() => setDeleting(null)}
        />
      )}
    </>
  );
}

function EditDialog({ spending, today, onSave, onDelete, onClose }: { spending: Spending; today: string; onSave: (s: Spending) => Promise<string>; onDelete: () => void; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
    ref.current?.querySelector<HTMLElement>('[name="amount"]')?.focus();
  }, []);
  return (
    <dialog ref={ref} className="dialog" onClose={onClose} aria-labelledby="spending-title">
      <div className="dialog-head">
        <h2 id="spending-title">支出を直す</h2>
        <button type="button" className="link" onClick={() => ref.current?.close()}>閉じる</button>
      </div>
      <SpendingForm initial={spending} today={today} onSave={onSave} onDelete={onDelete} />
    </dialog>
  );
}
