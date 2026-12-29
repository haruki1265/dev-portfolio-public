"use client";

// 会社の編集画面の「企業研究」の欄。
// 会社名を入れると、しょくばらぼ（厚労省）の候補が出て、選ぶと離職率・残業などが出典つきで入る。

import { useEffect, useState } from "react";
import { mergeFacts } from "@/lib/patch";
import { CONFIDENCES, FACTS, type Confidence, type Fact, type FactId, type Research } from "@/lib/research";
import { SHOKUBA_SOURCE, type ShokubaHit } from "@/lib/shokuba";

const MANUAL = "自分で入力";

type Props = {
  companyName: string;
  research: Research;
  today: string;
  onChange: (r: Research) => void;
};

type SearchState =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "done"; hits: ShokubaHit[] }
  | { kind: "error"; message: string };

export async function fetchShokuba(params: Record<string, string>): Promise<ShokubaHit[]> {
  const res = await fetch(`/api/shokuba?${new URLSearchParams(params)}`);
  const body = (await res.json().catch(() => ({}))) as { hits?: ShokubaHit[]; error?: string };
  if (!res.ok) throw new Error(body.error ?? "しょくばらぼを探せませんでした");
  return body.hits ?? [];
}

export default function ResearchFields({ companyName, research, today, onChange }: Props) {
  const [search, setSearch] = useState<SearchState>({ kind: "idle" });
  const [query, setQuery] = useState("");
  // 探す言葉。自分で書き換えるまでは会社名と同じ（「CTC」→「伊藤忠テクノソリューションズ」のように正式名で探し直せる）
  const [term, setTerm] = useState<string | null>(null);
  const searchFor = term ?? companyName;
  const linked = research.corporateNumber;

  // 会社名を打ち終わって少し待ったら探す（まだ法人を選んでいないときだけ）
  useEffect(() => {
    const q = searchFor.trim();
    if (linked || q.length < 2) return;
    let alive = true;
    const timer = window.setTimeout(() => {
      setQuery(q);
      setSearch({ kind: "loading" });
      fetchShokuba({ q })
        .then((hits) => alive && setSearch({ kind: "done", hits }))
        .catch((e: Error) => alive && setSearch({ kind: "error", message: e.message }));
    }, 400);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [searchFor, linked]);

  function pick(hit: ShokubaHit) {
    onChange({
      corporateNumber: hit.corporateNumber,
      linkedName: hit.name,
      facts: mergeFacts(research.facts, hit.facts, "shokuba"),
    });
    setSearch({ kind: "idle" });
  }

  function unlink() {
    // しょくばらぼから入れた数字も一緒に外す（別の会社の数字が残らないように）
    const facts = Object.fromEntries(
      Object.entries(research.facts).filter(([, f]) => !f.source.startsWith(SHOKUBA_SOURCE)),
    ) as Research["facts"];
    onChange({ corporateNumber: "", linkedName: "", facts });
  }

  function setFact(id: FactId, patch: Partial<Fact>) {
    const now = research.facts[id];
    const facts = { ...research.facts };
    const next: Fact = {
      value: "",
      source: MANUAL,
      url: "",
      asOf: today,
      confidence: "⚠️",
      ...now,
      ...patch,
    };
    // しょくばらぼの値を手で書き換えたら、もう「しょくばらぼの値」ではないので出典を付け替える
    if (patch.value !== undefined && now?.source.startsWith(SHOKUBA_SOURCE)) {
      Object.assign(next, { source: MANUAL, url: "", asOf: today, confidence: "⚠️" as Confidence });
    }
    if (!next.value.trim()) delete facts[id];
    else facts[id] = next;
    onChange({ ...research, facts });
  }

  return (
    <fieldset>
      <legend>
        企業研究 <span className="score-now">{Object.keys(research.facts).length}/{FACTS.length}項目</span>
      </legend>

      <div className="shokuba">
        {linked ? (
          <p className="hint">
            しょくばらぼの「{research.linkedName || "（名前不明）"}」（法人番号 {linked}）と結び付いています。{" "}
            <button type="button" className="link" onClick={unlink}>
              別の会社を選び直す
            </button>
          </p>
        ) : (
          <>
            <p className="hint">
              会社名を入れると、厚労省の「しょくばらぼ」に載っている会社の候補が出ます。選ぶと、離職率・残業・有給などが出典つきで入ります。
            </p>
            <label className="search-term">
              しょくばらぼで探す名前
              <input
                type="search"
                value={searchFor}
                onChange={(e) => setTerm(e.target.value)}
                placeholder="例：伊藤忠テクノソリューションズ"
              />
            </label>
            {search.kind === "loading" && <p className="hint">探しています…</p>}
            {search.kind === "error" && <p className="error">{search.message}</p>}
            {search.kind === "done" &&
              (search.hits.length === 0 ? (
                <p className="hint">「{query}」はしょくばらぼに見つかりませんでした（載っていない会社もあります）。</p>
              ) : (
                <ul className="hits" aria-label="しょくばらぼの候補">
                  {search.hits.map((h) => (
                    <li key={h.corporateNumber}>
                      <button type="button" className="hit" onClick={() => pick(h)}>
                        <span className="hit-name">{h.name}</span>
                        <span className="hit-meta">
                          {h.employees || "人数不明"}・取れる項目 {h.factCount}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              ))}
          </>
        )}
      </div>

      <div className="facts">
        {FACTS.map((f) => {
          const fact = research.facts[f.id];
          return (
            <div key={f.id} className="fact-edit">
              <label>
                {f.label}
                <input
                  value={fact?.value ?? ""}
                  placeholder={f.hint || "未取得"}
                  onChange={(e) => setFact(f.id, { value: e.target.value })}
                />
              </label>
              {fact && (
                <details className="source">
                  <summary>
                    {fact.confidence} {fact.source || "出典なし"}
                    {fact.asOf && `・${fact.asOf}`}
                  </summary>
                  <div className="source-fields">
                    <label>
                      出典
                      <input value={fact.source} onChange={(e) => setFact(f.id, { source: e.target.value })} />
                    </label>
                    <label>
                      URL
                      <input type="url" value={fact.url} onChange={(e) => setFact(f.id, { url: e.target.value })} />
                    </label>
                    <label>
                      いつの情報か
                      <input type="date" value={fact.asOf} onChange={(e) => setFact(f.id, { asOf: e.target.value })} />
                    </label>
                    <label>
                      確かさ
                      <select
                        value={fact.confidence}
                        onChange={(e) => setFact(f.id, { confidence: e.target.value as Confidence })}
                      >
                        <option value="">未設定</option>
                        {CONFIDENCES.map((c) => (
                          <option key={c} value={c}>
                            {c} {c === "✅" ? "一次情報で確認" : c === "🟡" ? "複数の二次情報" : "1つの情報源・未確認"}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                </details>
              )}
            </div>
          );
        })}
      </div>
      <p className="hint">
        しょくばらぼの数字は企業の自己申告です。出典：厚生労働省「職場情報総合サイト（しょくばらぼ）」のオープンデータを加工して表示。
      </p>
    </fieldset>
  );
}
