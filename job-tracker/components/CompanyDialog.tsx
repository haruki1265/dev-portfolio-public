"use client";

import { useEffect, useRef, useState } from "react";
import { localToday } from "@/lib/deadlines";
import { aiScoreOf, scoreOf } from "@/lib/scoring";
import ResearchFields from "./ResearchFields";
import { newId } from "@/lib/storage";
import { CRITERIA, STAGES, type Company, type CriterionId, type StageId } from "@/lib/types";

type Props = {
  initial: Company;
  isNew: boolean;
  /** 今ある分類の一覧（入力の候補に出す） */
  groups: string[];
  onSave: (c: Company) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
};

export default function CompanyDialog({ initial, isNew, groups, onSave, onDelete, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [c, setC] = useState<Company>(initial);
  const [error, setError] = useState("");

  useEffect(() => {
    ref.current?.showModal();
  }, []);

  const set = <K extends keyof Company>(key: K, value: Company[K]) => setC((prev) => ({ ...prev, [key]: value }));

  function setRating(id: CriterionId, value: string) {
    const ratings = { ...c.ratings };
    if (value === "") delete ratings[id];
    else ratings[id] = Number(value);
    set("ratings", ratings);
  }

  function setDeadline(id: string, patch: Partial<Company["deadlines"][number]>) {
    set(
      "deadlines",
      c.deadlines.map((d) => (d.id === id ? { ...d, ...patch } : d)),
    );
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const name = c.name.trim();
    if (!name) {
      setError("会社名を入れてください");
      return;
    }
    // 日付が入っていない締切は保存しない
    const deadlines = c.deadlines.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d.date));
    onSave({ ...c, name, role: c.role.trim(), group: c.group.trim(), deadlines });
  }

  const score = scoreOf(c.ratings).total;
  const aiTotal = aiScoreOf(c.aiScore).total;

  return (
    <dialog ref={ref} className="dialog" onClose={onClose} aria-labelledby="dialog-title">
      <form onSubmit={submit} noValidate>
        <div className="dialog-head">
          <h2 id="dialog-title">{isNew ? "会社を追加" : c.name || "会社"}</h2>
          <button type="button" className="link" onClick={() => ref.current?.close()}>
            閉じる
          </button>
        </div>

        <div className="fields two">
          <label>
            会社名（必須）
            <input
              value={c.name}
              onChange={(e) => {
                set("name", e.target.value);
                setError("");
              }}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? "name-error" : undefined}
              autoFocus
            />
            {error && (
              <span id="name-error" className="error">
                {error}
              </span>
            )}
          </label>
          <label>
            職種
            <input value={c.role} onChange={(e) => set("role", e.target.value)} placeholder="例：プロダクトエンジニア" />
          </label>
          <label>
            分類
            <input
              value={c.group}
              onChange={(e) => set("group", e.target.value)}
              list="group-options"
              placeholder="例：主要研究対象"
            />
            <datalist id="group-options">
              {groups.map((g) => (
                <option key={g} value={g} />
              ))}
            </datalist>
          </label>
          <label>
            今の段階
            <select value={c.stage} onChange={(e) => set("stage", e.target.value as StageId)}>
              {STAGES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <fieldset>
          <legend>締切・予定</legend>
          {c.deadlines.length === 0 && <p className="hint">ES の締切や面接の日を入れると、近い順に並びます。</p>}
          {c.deadlines.map((d) => (
            <div key={d.id} className="dl-edit">
              <label>
                <span className="visually-hidden">内容</span>
                <input value={d.title} placeholder="例：ES提出" onChange={(e) => setDeadline(d.id, { title: e.target.value })} />
              </label>
              <label>
                <span className="visually-hidden">日付</span>
                <input type="date" value={d.date} onChange={(e) => setDeadline(d.id, { date: e.target.value })} />
              </label>
              <label className="inline">
                <input type="checkbox" checked={d.done} onChange={(e) => setDeadline(d.id, { done: e.target.checked })} />
                完了
              </label>
              <button
                type="button"
                className="link"
                onClick={() => set("deadlines", c.deadlines.filter((x) => x.id !== d.id))}
              >
                消す
              </button>
            </div>
          ))}
          <button
            type="button"
            className="btn ghost small"
            onClick={() => set("deadlines", [...c.deadlines, { id: newId(), title: "", date: "", done: false }])}
          >
            ＋ 締切を追加
          </button>
        </fieldset>

        <fieldset>
          <legend>
            自分の評価（1〜5）<span className="score-now">{score === null ? "未評価" : `いま ${score}点`}</span>
          </legend>
          <div className="fields three">
            {CRITERIA.map((cr) => (
              <label key={cr.id}>
                {cr.label}（{cr.weight}点）
                <select value={c.ratings[cr.id] ?? ""} onChange={(e) => setRating(cr.id, e.target.value)}>
                  <option value="">未評価</option>
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          {c.aiScore && aiTotal !== null && (
            <p className="ai-score">
              AI の評価：<strong>{aiTotal}点</strong>（
              {CRITERIA.filter((cr) => c.aiScore?.points[cr.id] !== undefined)
                .map((cr) => `${cr.label} ${c.aiScore?.points[cr.id]}/${cr.weight}`)
                .join("・")}
              ）{c.aiScore.source && `　出典：${c.aiScore.source}`}
              {c.aiScore.asOf && `（${c.aiScore.asOf}）`}
              <br />
              自分の評価を付けると、比較やカードには自分の評価が出ます。
            </p>
          )}
        </fieldset>

        <ResearchFields
          companyName={c.name}
          research={c.research}
          today={localToday()}
          onChange={(r) => set("research", r)}
        />

        <label className="block">
          メモ
          <textarea rows={3} value={c.memo} onChange={(e) => set("memo", e.target.value)} placeholder="説明会で聞いたこと、選考の感触など" />
        </label>

        <div className="dialog-foot">
          {!isNew && (
            <button
              type="button"
              className="btn danger"
              onClick={() => {
                if (window.confirm(`${initial.name} を消します。元に戻せません。よろしいですか？`)) onDelete(initial.id);
              }}
            >
              この会社を消す
            </button>
          )}
          <span className="spacer" />
          <button type="button" className="btn ghost" onClick={() => ref.current?.close()}>
            やめる
          </button>
          <button type="submit" className="btn primary">
            保存
          </button>
        </div>
      </form>
    </dialog>
  );
}
