"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { collectDeadlines, daysLabel, localToday, nextOpenDeadline, type DeadlineItem } from "@/lib/deadlines";
import { ALL_GROUPS, filterByGroup, groupsOf, NO_GROUP } from "@/lib/groups";
import { cellOf, rankCompanies, shownScoreOf } from "@/lib/scoring";
import {
  applyResearchPatch,
  isResearchPatch,
  mergeFacts,
  newPatchFiles,
  parseResearchPatch,
  patchFileKey,
} from "@/lib/patch";
import type { PatchFilesResponse } from "@/app/api/research-patches/route";
import { emptyResearch } from "@/lib/research";
import { exactMatch } from "@/lib/shokuba";
import { createLocalStore, newId, parseData } from "@/lib/storage";
import { CRITERIA, STAGES, type AppData, type Company, type StageId } from "@/lib/types";
import CompanyDialog from "./CompanyDialog";
import { fetchShokuba } from "./ResearchFields";
import ResearchTable from "./ResearchTable";

// AI の調べ結果のうち、取り込み済みのファイルの印（会社のデータとは別に、この端末に覚えておく）
const IMPORTED_KEY = "job-tracker:v1:imported-research";

function loadImported(): string[] {
  try {
    const v: unknown = JSON.parse(window.localStorage.getItem(IMPORTED_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

type Tab = "board" | "deadlines" | "compare" | "research";

const TABS: { id: Tab; label: string }[] = [
  { id: "board", label: "選考ボード" },
  { id: "deadlines", label: "締切" },
  { id: "compare", label: "評価の比較" },
  { id: "research", label: "企業研究" },
];

const STATUS_TEXT: Record<DeadlineItem["status"], string> = {
  overdue: "期限切れ",
  today: "今日まで",
  soon: "もうすぐ",
  later: "",
  done: "", // 日数の欄に「完了」と出るので、札は付けない
};

function emptyCompany(stage: StageId = "interested", group = ""): Company {
  const now = new Date().toISOString();
  return { id: newId(), name: "", role: "", group, stage, memo: "", ratings: {}, aiScore: null, research: emptyResearch(), deadlines: [], createdAt: now, updatedAt: now };
}

export default function JobTracker() {
  // このコンポーネントはブラウザの中でだけ動く（page.tsx で ssr: false）ので、最初から localStorage を読める
  const store = useMemo(() => createLocalStore(window.localStorage), []);
  const [data, setData] = useState<AppData>(() => store.load());
  const [tab, setTab] = useState<Tab>("board");
  const [editing, setEditing] = useState<Company | null>(null);
  const [notice, setNotice] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const [groupFilter, setGroupFilter] = useState(ALL_GROUPS);
  const [filling, setFilling] = useState(false);
  const today = localToday();

  useEffect(() => {
    store.save(data);
  }, [data, store]);

  const groups = useMemo(() => groupsOf(data.companies), [data]);
  const hasUngrouped = data.companies.some((c) => !c.group);
  // 絞り込んだ分類が消えたら（会社を消した・読み込み直したなど）、「すべて」に戻して表示する
  const filter =
    groupFilter === ALL_GROUPS || (groupFilter === NO_GROUP ? hasUngrouped : groups.includes(groupFilter))
      ? groupFilter
      : ALL_GROUPS;
  const shown = useMemo(() => filterByGroup(data.companies, filter), [data, filter]);
  // 新しく追加する会社は、いま絞り込んでいる分類に入れる
  const newGroup = filter === ALL_GROUPS || filter === NO_GROUP ? "" : filter;

  // 上の「今日の要点」は、絞り込みに関係なく全社で数える
  const deadlines = useMemo(() => collectDeadlines(data.companies, today), [data, today]);
  const shownDeadlines = useMemo(() => collectDeadlines(shown, today), [shown, today]);
  const open = deadlines.filter((d) => d.status !== "done");
  const next = open[0];
  const urgent = open.filter((d) => d.status === "overdue" || d.status === "today" || d.status === "soon");
  const active = data.companies.filter((c) => c.stage !== "closed" && c.stage !== "offer").length;
  const offers = data.companies.filter((c) => c.stage === "offer").length;

  function upsert(company: Company) {
    const saved = { ...company, updatedAt: new Date().toISOString() };
    setData((d) => {
      const exists = d.companies.some((c) => c.id === saved.id);
      return {
        ...d,
        companies: exists ? d.companies.map((c) => (c.id === saved.id ? saved : c)) : [...d.companies, saved],
      };
    });
  }

  function remove(id: string) {
    setData((d) => ({ ...d, companies: d.companies.filter((c) => c.id !== id) }));
  }

  function moveStage(company: Company, stage: StageId) {
    upsert({ ...company, stage });
  }

  function toggleDone(item: DeadlineItem) {
    upsert({
      ...item.company,
      deadlines: item.company.deadlines.map((d) => (d.id === item.deadline.id ? { ...d, done: !d.done } : d)),
    });
  }

  function exportJson() {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `選考管理_${today}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function importJson(file: File) {
    const text = await file.text();
    let raw: unknown = null;
    try {
      raw = JSON.parse(text);
    } catch {
      // 下の parseData が同じ理由で失敗して、まとめて知らせる
    }
    if (isResearchPatch(raw)) {
      importResearchPatch(raw);
      return;
    }
    try {
      const imported = parseData(text);
      const ok = window.confirm(
        `${imported.companies.length}社のデータを読み込みます。今のデータ（${data.companies.length}社）は置き換わります。よろしいですか？`,
      );
      if (!ok) return;
      setData(imported);
      setNotice(`${imported.companies.length}社を読み込みました`);
    } catch {
      setNotice("読み込めませんでした。このアプリで書き出したファイルを選んでください");
    }
  }

  function importResearchPatch(raw: unknown) {
    try {
      const patch = parseResearchPatch(raw);
      const ok = window.confirm(
        `企業研究の追加ファイルです（${patch.items.length}社分）。選考の状況や締切はそのままで、企業研究の欄だけを書き足します。よろしいですか？`,
      );
      if (!ok) return;
      const result = applyResearchPatch(data, patch);
      setData(result.data);
      setNotice(
        `企業研究を ${result.updated.length}社に入れました` +
          (result.notFound.length ? `。見つからなかった会社：${result.notFound.join("、")}` : ""),
      );
    } catch {
      setNotice("企業研究の追加ファイルを読み込めませんでした");
    }
  }

  /**
   * しょくばらぼから、表示中の会社の数字をまとめて入れる。
   * 結び付け済みの会社は法人番号で取り直し、まだの会社は名前が1社とぴったり合うときだけ結び付ける。
   */
  /** 保管庫のフォルダにある、AI が調べた企業研究のうち、まだ取り込んでいないものを入れる */
  async function importAiResearch() {
    setFilling(true);
    try {
      const res = await fetch("/api/research-patches");
      if (!res.ok) throw new Error();
      const body = (await res.json()) as PatchFilesResponse;
      const fresh = newPatchFiles(body.files, loadImported());
      const skippedText = body.skipped.length ? `（形が違って読めなかったファイル：${body.skipped.join("、")}）` : "";
      if (fresh.length === 0) {
        setNotice(`新しい AI の調べ結果はありません。${skippedText}`);
        return;
      }
      const companies = fresh.reduce((n, f) => n + f.patch.items.length, 0);
      const ok = window.confirm(
        `AI の調べ結果が ${fresh.length}件（のべ${companies}社分）あります：${fresh.map((f) => f.file).join("、")}
企業研究の欄だけを書き足します（同じ項目は新しい値で上書き）。選考の状況や締切は変わりません。取り込みますか？`,
      );
      if (!ok) return;
      let next = data;
      const updated = new Set<string>();
      const notFound = new Set<string>();
      for (const f of fresh) {
        const r = applyResearchPatch(next, f.patch);
        next = r.data;
        r.updated.forEach((n) => updated.add(n));
        r.notFound.forEach((n) => notFound.add(n));
      }
      setData(next);
      window.localStorage.setItem(IMPORTED_KEY, JSON.stringify([...loadImported(), ...fresh.map(patchFileKey)]));
      setNotice(
        `AI の調べ結果を ${updated.size}社に入れました（${[...updated].join("、")}）。` +
          (notFound.size ? `アプリに見つからなかった会社：${[...notFound].join("、")}。` : "") +
          skippedText,
      );
    } catch {
      setNotice("AI の調べ結果を読めませんでした。アプリを npm run dev で動かしているか確かめてください。");
    } finally {
      setFilling(false);
    }
  }

  async function autoFill() {
    setFilling(true);
    const found = new Map<string, Company["research"]>();
    const ambiguous: string[] = [];
    let failed = "";
    for (const c of shown) {
      try {
        const corp = c.research.corporateNumber;
        const hit = corp
          ? (await fetchShokuba({ corp }))[0]
          : exactMatch(await fetchShokuba({ q: c.name }), c.name);
        if (!hit) {
          if (!corp) ambiguous.push(c.name);
          continue;
        }
        found.set(c.id, { corporateNumber: hit.corporateNumber, linkedName: hit.name, facts: mergeFacts(c.research.facts, hit.facts, "shokuba") });
      } catch (e) {
        failed = (e as Error).message;
        break;
      }
    }
    const now = new Date().toISOString();
    setData((d) => ({
      ...d,
      companies: d.companies.map((c) => {
        const r = found.get(c.id);
        return r ? { ...c, research: r, updatedAt: now } : c;
      }),
    }));
    setFilling(false);
    setNotice(
      failed
        ? `途中で止まりました：${failed}`
        : `${found.size}社に入れました。表の会社名の下に、結び付けた法人の名前と人数が出ます。別の会社になっていないか確かめてください。` +
            (ambiguous.length
              ? `自動で1社に決められなかった会社（${ambiguous.length}社）は、会社を開いて候補から選んでください：${ambiguous.join("、")}`
              : ""),
    );
  }

  return (
    <main className="app">
      <header className="top">
        <div>
          <h1>選考管理</h1>
          <p className="sub">データはこの端末のブラウザにだけ保存されます。ときどき「書き出し」で控えを取ってください。</p>
        </div>
        <div className="actions">
          <button className="btn ghost" onClick={exportJson}>書き出し</button>
          <button className="btn ghost" onClick={() => fileInput.current?.click()}>読み込み</button>
          <input
            ref={fileInput}
            type="file"
            accept="application/json"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void importJson(f);
              e.target.value = "";
            }}
          />
          <button className="btn primary" onClick={() => setEditing(emptyCompany("interested", newGroup))}>＋ 会社を追加</button>
        </div>
      </header>

      {notice && (
        <p className="notice" role="status">
          {notice} <button className="link" onClick={() => setNotice("")}>閉じる</button>
        </p>
      )}

      <section className="bento" aria-label="今日の要点">
        <div className="box key">
          <p className="box-label">いちばん近い締切</p>
          {next ? (
            <>
              <p className="big">{daysLabel(next)}</p>
              <p>
                {next.company.name}・{next.deadline.title || "締切"}（{next.deadline.date}）
              </p>
            </>
          ) : (
            <>
              <p className="big">なし</p>
              <p>
                {data.companies.length === 0
                  ? "会社を追加して、締切を入れると、ここに出ます。"
                  : "残っている締切はありません。"}
              </p>
            </>
          )}
        </div>
        <div className="box">
          <p className="box-label" title="期限切れ・今日・3日以内の締切">急ぎの締切</p>
          <p className="num">{urgent.length}<span>件</span></p>
        </div>
        <div className="box">
          <p className="box-label">選考中</p>
          <p className="num">{active}<span>社</span></p>
        </div>
        <div className="box">
          <p className="box-label">内定</p>
          <p className="num">{offers}<span>社</span></p>
        </div>
      </section>

      <div className="toolbar">
        <nav className="tabs" role="tablist" aria-label="表示の切り替え">
          {TABS.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={tab === t.id}
              className={tab === t.id ? "tab on" : "tab"}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </nav>
        {groups.length > 0 && (
          <label className="group-filter">
            分類
            <select value={filter} onChange={(e) => setGroupFilter(e.target.value)}>
              <option value={ALL_GROUPS}>すべて（{data.companies.length}社）</option>
              {groups.map((g) => (
                <option key={g} value={g}>
                  {g}（{data.companies.filter((c) => c.group === g).length}社）
                </option>
              ))}
              {hasUngrouped && groups.length > 0 && (
                <option value={NO_GROUP}>分類なし（{data.companies.filter((c) => !c.group).length}社）</option>
              )}
            </select>
          </label>
        )}
      </div>

      {data.companies.length === 0 ? (
        <div className="empty">
          <p className="big">まずは1社追加してみましょう</p>
          <p>会社名と今の段階だけで登録できます。締切や評価はあとから足せます。</p>
          <button className="btn primary" onClick={() => setEditing(emptyCompany())}>＋ 会社を追加</button>
        </div>
      ) : tab === "board" ? (
        <Board
          companies={shown}
          today={today}
          onOpen={setEditing}
          onMove={moveStage}
          onAdd={(s) => setEditing(emptyCompany(s, newGroup))}
        />
      ) : tab === "deadlines" ? (
        <DeadlineList items={shownDeadlines} onToggle={toggleDone} onOpen={setEditing} />
      ) : tab === "compare" ? (
        <Compare companies={shown} onOpen={setEditing} />
      ) : (
        <ResearchTable
          companies={shown}
          onOpen={setEditing}
          onAutoFill={() => void autoFill()}
          onImportAi={() => void importAiResearch()}
          busy={filling}
        />
      )}

      {editing && (
        <CompanyDialog
          key={editing.id}
          initial={editing}
          isNew={!data.companies.some((c) => c.id === editing.id)}
          groups={groups}
          onSave={(c) => {
            upsert(c);
            setEditing(null);
          }}
          onDelete={(id) => {
            remove(id);
            setEditing(null);
          }}
          onClose={() => setEditing(null)}
        />
      )}
    </main>
  );
}

function Board({
  companies,
  today,
  onOpen,
  onMove,
  onAdd,
}: {
  companies: Company[];
  today: string;
  onOpen: (c: Company) => void;
  onMove: (c: Company, s: StageId) => void;
  onAdd: (s: StageId) => void;
}) {
  return (
    <div className="board">
      {STAGES.map((stage) => {
        const list = companies.filter((c) => c.stage === stage.id);
        return (
          <section key={stage.id} className="column" aria-label={stage.label}>
            <h2 className="col-head">
              {stage.label} <span className="count">{list.length}</span>
            </h2>
            {list.map((c) => {
              const nextDl = nextOpenDeadline(c, today);
              const shown = shownScoreOf(c);
              return (
                <article key={c.id} className="card">
                  <button className="card-main" onClick={() => onOpen(c)}>
                    <span className="card-name">{c.name}</span>
                    {c.role && <span className="card-role">{c.role}</span>}
                    {nextDl && (
                      <span className={`dl ${nextDl.status}`}>
                        {nextDl.deadline.title || "締切"}：{daysLabel(nextDl)}
                      </span>
                    )}
                    {shown.total !== null && (
                      <span className="card-score">
                        {shown.by === "ai" ? "AI評価" : "評価"} {shown.total}点
                      </span>
                    )}
                  </button>
                  <label className="move">
                    <span className="visually-hidden">{c.name}の段階を変える</span>
                    <select value={c.stage} onChange={(e) => onMove(c, e.target.value as StageId)}>
                      {STAGES.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </article>
              );
            })}
            <button className="add-here" onClick={() => onAdd(stage.id)}>
              ＋ 追加
            </button>
          </section>
        );
      })}
    </div>
  );
}

function DeadlineList({
  items,
  onToggle,
  onOpen,
}: {
  items: DeadlineItem[];
  onToggle: (i: DeadlineItem) => void;
  onOpen: (c: Company) => void;
}) {
  if (items.length === 0) {
    return <p className="empty-line">締切はまだありません。会社を開いて「締切を追加」から入れてください。</p>;
  }
  return (
    <ul className="dl-list">
      {items.map((item) => (
        <li key={`${item.company.id}-${item.deadline.id}`} className={`dl-row ${item.status}`}>
          <label className="check">
            <input type="checkbox" checked={item.deadline.done} onChange={() => onToggle(item)} />
            <span className="visually-hidden">完了にする</span>
          </label>
          <span className="dl-days">{daysLabel(item)}</span>
          <span className="dl-what">
            <button className="link strong" onClick={() => onOpen(item.company)}>
              {item.company.name}
            </button>
            ・{item.deadline.title || "締切"}
          </span>
          <span className="dl-date">{item.deadline.date}</span>
          {STATUS_TEXT[item.status] && <span className={`tag ${item.status}`}>{STATUS_TEXT[item.status]}</span>}
        </li>
      ))}
    </ul>
  );
}

function Compare({ companies, onOpen }: { companies: Company[]; onOpen: (c: Company) => void }) {
  const ranked = rankCompanies(companies);
  const stageLabel = (id: StageId) => STAGES.find((s) => s.id === id)?.label ?? id;
  return (
    <div className="table-wrap">
      <p className="hint">
        6項目を 1〜5 で付けると、配点（働きやすさ20・給与20・技術20・プロダクト15・知名度15・将来10）で100点満点にします。付けていない項目は除いて計算します。
        自分の評価がまだない会社は、AI（就活エージェント）の評価を「AI」の印つきで出します（各項目は 1〜5 に直した値。合計は元の点のまま）。
      </p>
      <table className="compare">
        <thead>
          <tr>
            <th scope="col">順位</th>
            <th scope="col">会社</th>
            <th scope="col">段階</th>
            <th scope="col">合計</th>
            {CRITERIA.map((c) => (
              <th key={c.id} scope="col">
                {c.label}
                <span className="weight">{c.weight}点</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {ranked.map(({ company, score }, i) => (
            <tr key={company.id} className={i === 0 && score.total !== null ? "top-row" : undefined}>
              <td>{score.total === null ? "−" : i + 1}</td>
              <td>
                <button className="link strong" onClick={() => onOpen(company)}>
                  {company.name}
                </button>
              </td>
              <td>{stageLabel(company.stage)}</td>
              <td className="total">
                {score.total === null ? "未評価" : `${score.total}点`}
                {score.by === "ai" && <span className="tag ai">AI</span>}
                {score.total !== null && score.rated < CRITERIA.length && (
                  <span className="weight">{score.rated}/6項目</span>
                )}
              </td>
              {CRITERIA.map((c) => (
                <td key={c.id}>{cellOf(company, c.id, score.by)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
