"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ALL_FIELDS, fieldsOf } from "@/lib/cards";
import { localToday } from "@/lib/dates";
import { countDue, daysUntilNext, latestReviews, pickSession } from "@/lib/schedule";
import { createLocalStore, mergeData, newId, parseData, STORAGE_KEY } from "@/lib/storage";
import type { AppData, Card, Grade } from "@/lib/types";
import CardDialog from "./CardDialog";
import CardList from "./CardList";
import History from "./History";
import Icon from "./icons";
import ReviewSession from "./ReviewSession";
import Today from "./Today";

const TABS = [
  { id: "today", label: "今日" },
  { id: "cards", label: "カード" },
  { id: "history", label: "記録" },
] as const;
type Tab = (typeof TABS)[number]["id"];

const inField = (cards: Card[], field: string) => (field === ALL_FIELDS ? cards : cards.filter((c) => c.field === field));

function emptyCard(field: string): Card {
  const now = new Date().toISOString();
  return { id: newId(), term: "", field, problem: "", solution: "", mechanism: "", usage: "", myExplanation: "", reference: "", createdAt: now, updatedAt: now };
}

export default function StudyApp() {
  // このコンポーネントはブラウザの中でだけ動く（page.tsx で ssr: false）ので、最初から localStorage を読める
  const store = useMemo(() => createLocalStore(window.localStorage), []);
  const [first] = useState(() => store.load());
  const [data, setData] = useState<AppData>(first.data);
  const [notice, setNotice] = useState(
    first.recovered ? "保存データを読めなかったので、控えをブラウザに残して空の状態で始めました。書き出したファイルがあれば「読み込み」で戻せます。" : "",
  );
  const [tab, setTab] = useState<Tab>("today");
  const [pickedField, setPickedField] = useState(ALL_FIELDS);
  const [session, setSession] = useState<{ key: string; cards: Card[]; field: string; ahead: boolean; lastGrades: Map<string, Grade> } | null>(null);
  const [editing, setEditing] = useState<Card | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const today = localToday();

  // 別のタブで変えたら、こちらも読み直す（古い内容で上書きしないため）
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) setData(store.load().data);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [store]);

  function commit(next: AppData) {
    setData(next);
    try {
      store.save(next);
    } catch {
      setNotice("保存できませんでした（ブラウザの保存容量の上限など）。「書き出し」で控えを取ってください。");
    }
  }

  const fields = fieldsOf(data.cards);
  const field = fields.includes(pickedField) ? pickedField : ALL_FIELDS;
  const dueAll = countDue(data.cards, data.reviews, today);

  function start(f: string, ahead: boolean) {
    const cards = pickSession(inField(data.cards, f), data.reviews, { today, ahead });
    const lastGrades = new Map([...latestReviews(data.reviews)].map(([id, r]) => [id, r.grade]));
    setSession(cards.length ? { key: newId(), cards, field: f, ahead, lastGrades } : null);
  }

  function addReview(card: Card, grade: Grade, answer: string, saveAsMine: boolean) {
    const now = new Date();
    const at = now.toISOString();
    commit({
      ...data,
      cards: saveAsMine ? data.cards.map((c) => (c.id === card.id ? { ...c, myExplanation: answer, updatedAt: at } : c)) : data.cards,
      reviews: [...data.reviews, { id: newId(), cardId: card.id, date: localToday(now), at, grade, answer }],
    });
  }

  const isNew = editing !== null && !data.cards.some((c) => c.id === editing.id);

  function saveCard(card: Card) {
    const saved = { ...card, updatedAt: new Date().toISOString() };
    commit({ ...data, cards: isNew ? [saved, ...data.cards] : data.cards.map((c) => (c.id === saved.id ? saved : c)) });
    setEditing(null);
  }

  function deleteCard(card: Card) {
    if (!window.confirm(`「${card.term}」を、復習の記録ごと削除しますか？元に戻せません。`)) return;
    commit({ ...data, cards: data.cards.filter((c) => c.id !== card.id), reviews: data.reviews.filter((r) => r.cardId !== card.id) });
    setEditing(null);
  }

  function exportJson() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `IT用語ノート_${today}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function importJson(file: File) {
    try {
      const m = mergeData(data, parseData(await file.text()));
      commit(m.data);
      setNotice(`読み込みました：カードの追加 ${m.added}枚・更新 ${m.updated}枚、復習の記録 ${m.reviews}件`);
    } catch {
      setNotice("読み込めませんでした。このアプリで書き出した JSON か、README の形の JSON を選んでください。");
    }
  }

  function pickField(f: string) {
    setPickedField(f);
    if (tab === "history") setTab("cards"); // 記録は分野で絞らないので、カードの一覧で見せる
  }

  if (session) {
    const remaining = countDue(inField(data.cards, session.field), data.reviews, today);
    return (
      <main className="review">
        {notice && <p className="notice" role="status">{notice}</p>}
        <ReviewSession
          key={session.key}
          cards={session.cards}
          lastGrades={session.lastGrades}
          daysAfter={(card, grade) => daysUntilNext(data.reviews.filter((r) => r.cardId === card.id), grade, today)}
          onGrade={addReview}
          onClose={() => setSession(null)}
          onMore={!session.ahead && remaining > 0 ? () => start(session.field, false) : null}
        />
      </main>
    );
  }

  const io = (
    <>
      <button className="btn" onClick={exportJson}>書き出し</button>
      <button className="btn" onClick={() => fileInput.current?.click()}>読み込み</button>
    </>
  );

  return (
    <div className="app">
      <aside className="side">
        <p className="brand">IT用語ノート</p>
        <nav className="tabs" aria-label="画面">
          {TABS.map((t) => (
            <button key={t.id} className="nav" aria-current={tab === t.id ? "page" : undefined} onClick={() => setTab(t.id)}>
              <Icon name={t.id} />
              <span>{t.label}</span>
              {t.id === "today" && dueAll > 0 && <span className="count">{dueAll}<span className="sr">枚</span></span>}
            </button>
          ))}
        </nav>
        <div className="fields" role="group" aria-label="分野で絞る">
          <p className="label">分野</p>
          {[ALL_FIELDS, ...fields].map((f) => (
            <button key={f} className="nav" aria-pressed={field === f} onClick={() => pickField(f)}>
              <span>{f === ALL_FIELDS ? "すべて" : f}</span>
              <span className="count">{inField(data.cards, f).length}<span className="sr">枚</span></span>
            </button>
          ))}
        </div>
        <div className="io">{io}</div>
      </aside>

      <main className="main">
        {notice && <p className="notice" role="status">{notice}</p>}
        {tab !== "history" && (
          <label className="field phone-only">
            分野
            <select value={field} onChange={(e) => pickField(e.target.value)}>
              <option value={ALL_FIELDS}>すべて</option>
              {fields.map((f) => <option key={f}>{f}</option>)}
            </select>
          </label>
        )}
        {tab === "today" && (
          <Today data={data} cards={inField(data.cards, field)} fieldLabel={field === ALL_FIELDS ? "" : field} today={today} onStart={(ahead) => start(field, ahead)} />
        )}
        {tab === "cards" && (
          <CardList data={data} field={field} today={today} onEdit={setEditing} onAdd={() => setEditing(emptyCard(field === ALL_FIELDS ? "" : field))} />
        )}
        {tab === "history" && (
          <>
            <History data={data} today={today} />
            <div className="row phone-only">{io}</div>
          </>
        )}
      </main>

      <input
        ref={fileInput}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = ""; // 同じファイルをもう一度選べるようにする
          if (file) void importJson(file);
        }}
      />
      {editing && (
        <CardDialog key={editing.id} card={editing} isNew={isNew} fields={fields} onSave={saveCard} onDelete={() => deleteCard(editing)} onClose={() => setEditing(null)} />
      )}
    </div>
  );
}
