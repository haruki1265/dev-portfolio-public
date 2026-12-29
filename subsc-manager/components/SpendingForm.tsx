"use client";

import { useRef, useState } from "react";
import { isDate } from "@/lib/dates";
import { isValidPrice, MAX_PRICE } from "@/lib/storage";
import { SPEND_CATEGORIES, type SpendCategory, type Spending } from "@/lib/types";

type Props = {
  /** なければ新しく記録する */
  initial?: Spending;
  today: string;
  /** 保存できたら空、できなければ理由を返す。できなければ入力を残す */
  onSave: (s: Spending) => Promise<string>;
  onDelete?: () => void;
};

type Errors = { amount?: string; category?: string; date?: string };

export default function SpendingForm({ initial, today, onSave, onDelete }: Props) {
  const ref = useRef<HTMLFormElement>(null);
  // 送り直しても二重に入らないよう、保存できるまで同じ id を使う
  const [id, setId] = useState(() => initial?.id ?? crypto.randomUUID());
  const [amount, setAmount] = useState(initial ? String(initial.amount) : "");
  const [category, setCategory] = useState<SpendCategory | null>(initial?.category ?? null);
  // 変えるまでは今日にする（開いたまま日をまたいでも、今日に合わせる）
  const [pickedDate, setPickedDate] = useState<string | null>(initial?.date ?? null);
  const date = pickedDate ?? today;
  const [memo, setMemo] = useState(initial?.memo ?? "");
  const [errors, setErrors] = useState<Errors>({});
  const [state, setState] = useState<"idle" | "saving" | "saved">("idle");
  const [failure, setFailure] = useState("");
  const currency = initial?.currency ?? "JPY";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (state === "saving") return;
    const text = amount.normalize("NFKC").replace(/[,\s¥円]/g, "");
    const value = Number(text);
    const found: Errors = {};
    if (!text || value === 0 || !isValidPrice(value, currency)) {
      found.amount = `1〜${MAX_PRICE.toLocaleString()}の${currency === "JPY" ? "整数" : "数字（小数は2桁まで）"}で入れてください`;
    }
    if (!category) found.category = "種類を選んでください";
    if (!isDate(date)) found.date = "日付を入れてください";
    else if (date > today) found.date = "まだ来ていない日です";
    setErrors(found);
    const first = (["amount", "category", "date"] as const).find((k) => found[k]);
    if (first || !category) {
      ref.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      return;
    }
    setState("saving");
    const reason = await onSave({ id, date, amount: value, currency, category, memo: memo.trim(), auto: initial?.auto ?? false });
    setFailure(reason);
    setState(reason ? "idle" : "saved");
    if (reason || initial) return;
    // まとめて入れるときに楽なように、日付だけは残す
    setId(crypto.randomUUID());
    setAmount("");
    setCategory(null);
    setMemo("");
    ref.current?.querySelector<HTMLElement>('[name="amount"]')?.focus();
  }

  const errorProps = (key: keyof Errors) => ({
    "aria-invalid": errors[key] ? true : undefined,
    "aria-describedby": errors[key] ? `spending-${key}-error` : undefined,
  });
  const errorText = (key: keyof Errors) => errors[key] && <span className="error" id={`spending-${key}-error`}>{errors[key]}</span>;

  return (
    <form ref={ref} className="spending-form" onSubmit={submit} onChange={() => state === "saved" && setState("idle")} noValidate>
      <label className="amount">
        金額（{currency === "JPY" ? "円" : currency}）
        <input name="amount" inputMode={currency === "JPY" ? "numeric" : "decimal"} value={amount} onChange={(e) => setAmount(e.target.value)} autoComplete="off" {...errorProps("amount")} />
        {errorText("amount")}
      </label>
      <div className="kinds" role="radiogroup" aria-label="種類" {...errorProps("category")}>
        {SPEND_CATEGORIES.map((c) => (
          <label key={c} className="kind">
            <input type="radio" name="category" checked={category === c} onChange={() => setCategory(c)} /> {c}
          </label>
        ))}
      </div>
      {errorText("category")}
      <div className="fields two">
        <label>
          日付
          <input name="date" type="date" max={today} value={date} onChange={(e) => setPickedDate(e.target.value)} {...errorProps("date")} />
          {errorText("date")}
        </label>
        <label>
          メモ（なくてもよい）
          <input name="memo" value={memo} onChange={(e) => setMemo(e.target.value)} autoComplete="off" />
        </label>
      </div>
      {failure && <p className="error" role="alert">{failure}入力した内容は残してあります。</p>}
      <div className="dialog-foot">
        {onDelete && <button type="button" className="btn danger" onClick={onDelete}>削除</button>}
        <span className="spacer saved" role="status">{state === "saved" && "記録しました"}</span>
        <button className="btn primary" disabled={state === "saving"}>{state === "saving" ? "保存中…" : initial ? "保存" : "記録する"}</button>
      </div>
    </form>
  );
}
