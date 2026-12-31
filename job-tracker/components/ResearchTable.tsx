"use client";

// 「企業の比較」の中の、企業研究（年収・初任給・離職率など）の表。列の見出しを押すと、その数字で並べ替える。

import { useState } from "react";
import { FACTS, leadingNumber, type Fact, type FactId } from "@/lib/research";
import type { Company } from "@/lib/types";

type Sort = { id: FactId; dir: "asc" | "desc" } | null;

/** 「3.2%（直近3年度の新卒 …）」を、大きく見せる部分と、小さく添える部分に分ける */
function splitNote(value: string): [string, string] {
  const at = value.indexOf("（");
  return at > 0 ? [value.slice(0, at), value.slice(at)] : [value, ""];
}

function Cell({ fact }: { fact: Fact | undefined }) {
  if (!fact) return <span className="none">未取得</span>;
  const [main, note] = splitNote(fact.value);
  const title = [fact.source, fact.asOf && `${fact.asOf}時点`, fact.url].filter(Boolean).join("\n");
  return (
    <span className="fact" title={title}>
      <span className="fact-main">
        {main}
        {fact.confidence && <span className="conf">{fact.confidence}</span>}
      </span>
      {note && <span className="fact-note">{note}</span>}
    </span>
  );
}

export default function ResearchTable({
  companies,
  onOpen,
  onAutoFill,
  onImportAi,
  busy,
}: {
  companies: Company[];
  onOpen: (c: Company) => void;
  onAutoFill: () => void;
  onImportAi: () => void;
  busy: boolean;
}) {
  const [sort, setSort] = useState<Sort>(null);

  const rows = [...companies];
  if (sort) {
    rows.sort((a, b) => {
      const x = leadingNumber(a.research.facts[sort.id]?.value ?? "");
      const y = leadingNumber(b.research.facts[sort.id]?.value ?? "");
      if (x === null && y === null) return 0;
      if (x === null) return 1; // 数字のない会社は、向きにかかわらず最後
      if (y === null) return -1;
      return sort.dir === "asc" ? x - y : y - x;
    });
  }

  function toggle(id: FactId) {
    setSort((s) => (s?.id !== id ? { id, dir: "desc" } : s.dir === "desc" ? { id, dir: "asc" } : null));
  }

  const linked = companies.filter((c) => c.research.corporateNumber).length;

  return (
    <div className="table-wrap">
      <div className="research-head">
        <p className="hint">
          見出しを押すと、その数字で並べ替えます（もう一度押すと逆順、3回目で元に戻る）。数字にマウスを乗せると出典が出ます。
          ✅ 一次情報 ／ 🟡 複数の二次情報 ／ ⚠️ 未確認。
        </p>
        <div className="research-actions">
          {!process.env.NEXT_PUBLIC_HOSTED && (
            <button className="btn primary small" onClick={onImportAi} disabled={busy}>
              AI の調べ結果を取り込む
            </button>
          )}
          <button className="btn ghost small" onClick={onAutoFill} disabled={busy}>
          {busy ? "取っています…" : `しょくばらぼから自動で入れる（結び付け済み ${linked}/${companies.length}社）`}
          </button>
        </div>
      </div>
      <table className="compare research">
        <thead>
          <tr>
            <th scope="col">会社</th>
            {FACTS.map((f) => (
              <th key={f.id} scope="col" aria-sort={sort?.id === f.id ? (sort.dir === "asc" ? "ascending" : "descending") : undefined}>
                <button className="sort" onClick={() => toggle(f.id)}>
                  {f.label}
                  <span aria-hidden="true">{sort?.id === f.id ? (sort.dir === "asc" ? " ↑" : " ↓") : ""}</span>
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((c) => (
            <tr key={c.id}>
              <th scope="row">
                <button className="link strong" onClick={() => onOpen(c)}>
                  {c.name}
                </button>
                {c.research.linkedName && (
                  <span className="linked">
                    {c.research.linkedName}
                    {c.research.facts.employees && `・${splitNote(c.research.facts.employees.value)[0]}`}
                  </span>
                )}
              </th>
              {FACTS.map((f) => (
                <td key={f.id}>
                  <Cell fact={c.research.facts[f.id]} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="hint">
        <a href="https://shokuba.mhlw.go.jp" target="_blank" rel="noreferrer">職場情報総合サイト（しょくばらぼ）</a>（厚生労働省）のデータを加工して作成（新卒の離職率は、直近3年度の採用者数と離職者数から計算）。しょくばらぼの数字は企業の自己申告で、会社ごとに対象（正社員だけか、全員か）が違うことがあります。
      </p>
    </div>
  );
}
