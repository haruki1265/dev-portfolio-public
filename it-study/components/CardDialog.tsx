"use client";

import { useEffect, useRef, useState } from "react";
import type { Card } from "@/lib/types";

const LONG_FIELDS = [
  { key: "problem", label: "課題", hint: "何に困っていた？" },
  { key: "solution", label: "解決策", hint: "どうやって解決する？" },
  { key: "mechanism", label: "仕組み", hint: "どう動く？" },
  { key: "usage", label: "使われ方", hint: "どこで使われている？" },
  { key: "myExplanation", label: "自分の言葉での説明", hint: "人に話すつもりで書く（あとからでもよい）" },
] as const;

type Props = {
  card: Card;
  isNew: boolean;
  fields: string[];
  onSave: (card: Card) => void;
  onDelete: () => void;
  onClose: () => void;
};

export default function CardDialog({ card, isNew, fields, onSave, onDelete, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState(card);

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  function close() {
    const changed = JSON.stringify(draft) !== JSON.stringify(card);
    if (!changed || window.confirm("書きかけの内容を捨てて閉じますか？")) onClose();
  }

  return (
    <dialog ref={ref} className="dialog" aria-labelledby="dialog-title" onCancel={(e) => { e.preventDefault(); close(); }}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (draft.term.trim()) onSave({ ...draft, term: draft.term.trim(), field: draft.field.trim() });
        }}
      >
        <h2 id="dialog-title">{isNew ? "カードを追加" : "カードを編集"}</h2>
        <div className="two">
          <label className="field">
            用語（必須）
            <input value={draft.term} required pattern=".*\S.*" title="用語を入れてください" onChange={(e) => setDraft({ ...draft, term: e.target.value })} />
          </label>
          <label className="field">
            分野（新しい名前も書ける）
            <input value={draft.field} list="field-list" onChange={(e) => setDraft({ ...draft, field: e.target.value })} />
          </label>
          <datalist id="field-list">{fields.map((f) => <option key={f} value={f} />)}</datalist>
        </div>
        {LONG_FIELDS.map((f) => (
          <label key={f.key} className="field">
            {f.label}
            <textarea rows={3} value={draft[f.key]} placeholder={f.hint} onChange={(e) => setDraft({ ...draft, [f.key]: e.target.value })} />
          </label>
        ))}
        <label className="field">
          出典（URL や本の名前）
          <input value={draft.reference} onChange={(e) => setDraft({ ...draft, reference: e.target.value })} />
        </label>
        <div className="row foot">
          <button type="submit" className="btn primary">保存</button>
          <button type="button" className="btn" onClick={close}>やめる</button>
          {!isNew && <button type="button" className="btn danger" onClick={onDelete}>削除</button>}
        </div>
      </form>
    </dialog>
  );
}
