"use client";

import { useEffect, useRef, useState } from "react";
import { stateOf } from "@/lib/billing";
import { cancelPageOf, toCancelUrl } from "@/lib/cancel";
import { isDate } from "@/lib/dates";
import { isValidPrice, MAX_PRICE } from "@/lib/storage";
import { CATEGORIES, CURRENCIES, CYCLES, type Currency, type Cycle, type Subscription } from "@/lib/types";

type Props = {
  /** null なら新しく追加する */
  initial: Subscription | null;
  /** 検討中のものを契約したとき。日付を入れるところから始める */
  joining?: boolean;
  today: string;
  onSave: (s: Subscription) => void;
  onDelete: (s: Subscription) => void;
  onClose: () => void;
};

const CURRENCY_LABEL: Record<Currency, string> = { JPY: "円", USD: "ドル", EUR: "ユーロ" };

type Status = "trial" | "paid" | "considering";
const STATUSES: { id: Status; label: string; expenseLabel?: string }[] = [
  { id: "trial", label: "無料期間中" },
  { id: "paid", label: "有料", expenseLabel: "払っている" },
  { id: "considering", label: "検討中", expenseLabel: "検討中" },
];

type Errors = { name?: string; price?: string; date?: string; cancelUrl?: string };

export default function SubscriptionDialog({ initial, joining = false, today, onSave, onDelete, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  // 過ぎた日付ではなく、いまの状態（無料期間中か、次の支払日はいつか）を見せる
  const [shown] = useState(() => (initial && !initial.considering ? stateOf(initial, today) : null));
  const [name, setName] = useState(initial?.name ?? "");
  const [price, setPrice] = useState(initial ? String(initial.price) : "");
  const [currency, setCurrency] = useState<Currency>(initial?.currency ?? "JPY");
  const [cycle, setCycle] = useState<Cycle>(initial?.cycle ?? "monthly");
  const [expense, setExpense] = useState(initial?.expense ?? false);
  const [status, setStatus] = useState<Status>(shown ? shown.kind : initial && !joining ? "considering" : "trial");
  const trial = !expense && status === "trial";
  const considering = status === "considering";
  const [date, setDate] = useState(shown?.nextDate ?? "");
  const [category, setCategory] = useState(initial?.category ?? "");
  const [memo, setMemo] = useState(initial?.memo ?? "");
  const [cancelUrl, setCancelUrl] = useState(initial?.cancelUrl ?? "");
  const [errors, setErrors] = useState<Errors>({});

  useEffect(() => {
    ref.current?.showModal();
    // そのままだと「閉じる」に当たり、Enter で閉じてしまう
    ref.current?.querySelector<HTMLElement>(joining ? '[name="date"]' : '[name="name"]')?.focus();
  }, [joining]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    // 全角の数字や桁区切りのカンマも受け付ける
    const priceText = price.normalize("NFKC").replace(/[,\s]/g, "");
    const amount = Number(priceText);
    const found: Errors = {};
    if (!name.trim()) found.name = "名前を入れてください";
    if (!priceText || !isValidPrice(amount, currency)) {
      found.price = `0〜${MAX_PRICE.toLocaleString()}の数字で入れてください（${currency === "JPY" ? "円は整数" : "小数は2桁まで"}）`;
    }
    if (considering) {
      // まだ契約していないので、日付はいらない
    } else if (!isDate(date)) found.date = "日付を入れてください";
    else if (trial && date < today) found.date = "もう過ぎた日です。有料になっているなら「有料」を選んでください";
    if (!expense && cancelUrl.trim() && !toCancelUrl(cancelUrl)) found.cancelUrl = "https:// から始まるアドレスを入れてください";
    setErrors(found);
    const first = (["name", "date", "price", "cancelUrl"] as const).find((k) => found[k]);
    if (first) {
      ref.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      return;
    }
    // 日付まわりを変えていなければ元の起点を残す（31日払いを2月に編集しても、28日払いに変わらないように）
    const sameSchedule =
      !considering && initial && shown && date === shown.nextDate && cycle === initial.cycle && trial === (shown.kind === "trial");
    onSave({
      id: initial?.id ?? crypto.randomUUID(),
      name: name.trim(),
      price: amount,
      currency,
      cycle,
      startsOn: considering ? today : sameSchedule ? initial.startsOn : date,
      trial: sameSchedule && !expense ? initial.trial : trial,
      canceled: considering ? false : (initial?.canceled ?? false),
      expense,
      considering,
      category: category.trim(),
      memo: memo.trim(),
      cancelUrl: expense ? "" : (toCancelUrl(cancelUrl) ?? ""),
      postedUntil: sameSchedule ? initial.postedUntil : "",
    });
  }

  const autoPage = cancelPageOf({ name, memo, cancelUrl: "" });

  const errorProps = (key: keyof Errors) => ({
    "aria-invalid": errors[key] ? true : undefined,
    "aria-describedby": errors[key] ? `${key}-error` : undefined,
  });
  const errorText = (key: keyof Errors) =>
    errors[key] && <span className="error" id={`${key}-error`}>{errors[key]}</span>;

  return (
    <dialog ref={ref} className="dialog" onClose={onClose} aria-labelledby="dialog-title">
      <form onSubmit={submit} noValidate>
        <div className="dialog-head">
          <h2 id="dialog-title">{initial ? "編集" : "追加"}</h2>
          <button type="button" className="link" onClick={() => ref.current?.close()}>閉じる</button>
        </div>

        <div className="choices" role="radiogroup" aria-label="種類">
          <label className="choice">
            <input type="radio" name="kind" checked={!expense} onChange={() => setExpense(false)} /> サブスク
          </label>
          <label className="choice">
            <input type="radio" name="kind" checked={expense} onChange={() => setExpense(true)} /> 定期の出費
          </label>
        </div>
        {expense && <p className="hint">美容院やコンタクトなど、決まってかかるお金です。</p>}

        <label>
          名前（必須）
          <input name="name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" {...errorProps("name")} />
          {errorText("name")}
        </label>

        <fieldset>
          <legend>いまの状態</legend>
          <div className="choices">
            {STATUSES.filter((s) => !expense || s.expenseLabel).map((s) => (
              <label key={s.id} className="choice">
                <input type="radio" name="status" checked={s.id === (expense && status === "trial" ? "paid" : status)} onChange={() => setStatus(s.id)} /> {expense ? s.expenseLabel : s.label}
              </label>
            ))}
          </div>
          {!considering && (
            <label>
              {expense ? "次に払う日（必須）" : trial ? "有料になる日（必須）" : "次の更新日（必須）"}
              <input name="date" type="date" value={date} onChange={(e) => setDate(e.target.value)} {...errorProps("date")} />
              {errorText("date")}
            </label>
          )}
          <p className="hint">
            {considering
              ? `いまの合計には入れず、${expense ? "始めたら" : "契約したら"}いくらになるかだけを出します。`
              : expense
                ? "だいたいで大丈夫です。過ぎたら、払い方に合わせて次の日に自動で進みます。"
                : trial
                  ? "「〇日まで無料」とだけ書いてあるときは、その日を入れてください（早めに知らせるため）。"
                  : "過ぎたら、払い方に合わせて次の更新日に自動で進みます。"}
          </p>
        </fieldset>

        <div className="fields three">
          <label>
            {trial ? "有料になったあとの料金（必須）" : expense ? "金額（必須）" : "料金（必須）"}
            <input name="price" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} autoComplete="off" {...errorProps("price")} />
            {errorText("price")}
          </label>
          <label>
            通貨
            <select value={currency} onChange={(e) => setCurrency(e.target.value as Currency)}>
              {CURRENCIES.map((c) => <option key={c} value={c}>{CURRENCY_LABEL[c]}</option>)}
            </select>
          </label>
          <label>
            払い方
            <select value={cycle} onChange={(e) => setCycle(e.target.value as Cycle)}>
              {CYCLES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
          </label>
        </div>

        <label>
          分類
          <input list="categories" value={category} onChange={(e) => setCategory(e.target.value)} autoComplete="off" />
          <datalist id="categories">{CATEGORIES.map((c) => <option key={c} value={c} />)}</datalist>
        </label>

        {!expense && <label>
          解約ページの URL
          <input name="cancelUrl" type="url" value={cancelUrl} onChange={(e) => setCancelUrl(e.target.value)} autoComplete="off" {...errorProps("cancelUrl")} />
          {errorText("cancelUrl")}
          <span className="hint">
            {autoPage
              ? `空のままなら、一覧から ${new URL(autoPage.url).hostname} を開けます。Apple 経由の支払いなら、メモに「Apple」と書いてください。`
              : "貼っておくと、一覧からすぐ開けます。"}
          </span>
        </label>}

        <label>
          メモ
          <textarea rows={2} value={memo} onChange={(e) => setMemo(e.target.value)} />
          <span className="hint">カード番号やパスワードは書かないでください。</span>
        </label>

        <div className="dialog-foot">
          {initial && <button type="button" className="btn danger" onClick={() => onDelete(initial)}>削除</button>}
          <span className="spacer" />
          <button className="btn primary">保存</button>
        </div>
      </form>
    </dialog>
  );
}
