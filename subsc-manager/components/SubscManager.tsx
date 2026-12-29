"use client";

import { useEffect, useMemo, useState } from "react";
import { focusOf, formatMoney, selectedTotals, sortByNext, totalsOf, type Item, type Total } from "@/lib/billing";
import { cancelPageOf } from "@/lib/cancel";
import { addDays, formatDate, localToday } from "@/lib/dates";
import { ConflictError, type Store } from "@/lib/store";
import { CYCLES, type AppData, type Subscription } from "@/lib/types";
import ConfirmDialog from "./ConfirmDialog";
import SubscriptionDialog from "./SubscriptionDialog";
import Timeline from "./Timeline";

/** 今日の日付。日をまたいで開いたままでも、数え直す。 */
function useToday(): string {
  const [today, setToday] = useState(() => localToday());
  useEffect(() => {
    const update = () => setToday(localToday());
    const timer = window.setInterval(update, 60_000);
    document.addEventListener("visibilitychange", update);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  return today;
}

function priceLabel(s: Subscription): string {
  const unit = CYCLES.find((c) => c.id === s.cycle)?.unit;
  return `${formatMoney(s.price, s.currency)}／${unit}`;
}

const SERVER_DOWN =
  "アプリの裏の動きが止まっていて、読み書きができません。デスクトップのアイコンから開き直してください。直前に変えた内容は、保存できていないことがあります。";

export default function SubscManager({ store, initial }: { store: Store; initial: AppData }) {
  const [data, setData] = useState<AppData>(initial);
  // null：閉じている、"new"：追加、それ以外：編集する契約
  const [editing, setEditing] = useState<Subscription | "new" | null>(null);
  const [joining, setJoining] = useState<Subscription | null>(null);
  const [deleting, setDeleting] = useState<Subscription | null>(null);
  // この画面で「解約した」を押した契約。元の場所に切れた券として残し、すぐ戻せるようにする
  const [torn, setTorn] = useState<string[]>([]);
  // 合計を見たくて選んだもの。見くらべるための一時的なものなので保存しない
  const [selected, setSelected] = useState<string[]>([]);
  const [notice, setNotice] = useState("");
  const today = useToday();

  // 別の窓で変えた内容を、この窓に戻ってきたときに取り込む
  useEffect(() => {
    const refresh = () => {
      store.load().then(
        (loaded) => loaded && setData(loaded.data),
        () => setNotice(SERVER_DOWN),
      );
    };
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, [store]);

  /** 専用の窓には再読み込みのボタンがないので、画面から読み直す。止まっているときは、エラーの画面に移らず知らせる */
  function reload() {
    store.load().then(
      () => window.location.reload(),
      () => setNotice(SERVER_DOWN),
    );
  }

  function commit(subscriptions: Subscription[], message = "") {
    const next: AppData = { version: 1, subscriptions };
    setData(next);
    setNotice("");
    store.save(next).then(
      () => message && setNotice(message),
      (error: unknown) => {
        if (!(error instanceof ConflictError)) return setNotice(SERVER_DOWN);
        if (error.current) setData(error.current);
        setNotice("ほかの窓で変わっていたので、最新の内容に読み直しました。いまの操作は保存していないので、もう一度行ってください。");
      },
    );
  }

  const subs = data.subscriptions;
  const items = useMemo(() => sortByNext(subs, today), [subs, today]);
  const totals = useMemo(() => totalsOf(subs, today), [subs, today]);
  const trials = items.filter((i) => i.state.kind === "trial");
  const focus = focusOf(items);
  const isTorn = (s: Subscription) => s.canceled && torn.includes(s.id);
  const tickets = sortByNext(subs.map((s) => (isTorn(s) ? { ...s, canceled: false } : s)), today);
  const considering = subs.filter((s) => s.considering && !s.canceled);
  const canceled = subs.filter((s) => s.canceled && !isTorn(s));
  const selection = selectedTotals(subs, selected);
  const selectable = subs.filter((s) => !s.canceled);

  function toggleSelected(id: string) {
    setSelected((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
  }

  function closeDialog() {
    setEditing(null);
    setJoining(null);
  }

  function save(s: Subscription) {
    commit(subs.some((x) => x.id === s.id) ? subs.map((x) => (x.id === s.id ? s : x)) : [...subs, s]);
    closeDialog();
  }

  function remove(s: Subscription) {
    commit(subs.filter((x) => x.id !== s.id), `「${s.name}」を削除しました`);
    setDeleting(null);
    closeDialog();
  }

  function setCanceled(id: string, value: boolean) {
    commit(subs.map((x) => (x.id === id ? { ...x, canceled: value } : x)));
    if (value) setTorn((ids) => [...ids, id]);
  }

  return (
    <main className="app">
      <header className="top">
        <h1>サブスク管理</h1>
        <div className="actions">
          <button className="btn" onClick={reload} title="最新の内容に読み直す">↻ 更新</button>
          <button className="btn primary" onClick={() => setEditing("new")}>＋ 追加</button>
        </div>
      </header>

      {notice && (
        <p className="notice" role="status">
          {notice} <button className="link" onClick={() => setNotice("")}>閉じる</button>
        </p>
      )}

      <div className="hero">
        <Headline item={focus} otherTrials={trials.filter((i) => i !== focus).length} />
        <section className="stats" aria-label="合計">
          <Stat label="いまの月の合計" note={`1か月分にならした額${totals.expenses.length ? `（うち定期の出費 ${totals.expenses.map((t) => formatMoney(t.monthly, t.currency)).join("・")}）` : ""}`} totals={totals.now} field="monthly" />
          <Stat label="いまの年の合計" note="1年続いた場合" totals={totals.now} field="yearly" />
          {trials.length > 0 && (
            <Stat label="無料が全部有料になると" note={`無料期間中の${trials.length}件を足した月の額`} totals={totals.afterTrials} field="monthly" />
          )}
          {considering.length > 0 && (
            <Stat label="検討中も全部契約すると" note={`検討中の${considering.length}件${trials.length ? "と無料期間中" : ""}を足した月の額`} totals={totals.withConsidering} field="monthly" />
          )}
        </section>
      </div>
      {focus && <Timeline items={items} today={today} focus={focus.sub.id} />}

      <section className="list-section" aria-labelledby="list-title">
        <div className="list-head">
          <h2 id="list-title">支払日が近い順</h2>
          {selectable.length > 0 && <p className="meta">左の四角で選ぶと、選んだものだけの合計が下に出ます。</p>}
        </div>
        {tickets.length === 0 ? (
          <div className="empty">
            <p>{subs.length === 0 ? "まだ何も入っていません。無料期間中のものから入れるのがおすすめです。" : "契約中のものはありません。"}</p>
            <button className="btn primary" onClick={() => setEditing("new")}>＋ 追加</button>
          </div>
        ) : (
          <ul className="rows">
            {tickets.map((i) => {
              const original = subs.find((s) => s.id === i.sub.id)!;
              return (
                <Ticket
                  key={i.sub.id}
                  item={i}
                  torn={original.canceled}
                  selected={selected.includes(original.id)}
                  onSelect={() => toggleSelected(original.id)}
                  onEdit={() => setEditing(original)}
                  onToggle={() => setCanceled(original.id, !original.canceled)}
                />
              );
            })}
          </ul>
        )}
      </section>

      {considering.length > 0 && (
        <section className="list-section" aria-labelledby="considering-title">
          <div className="list-head"><h2 id="considering-title">検討中</h2></div>
          <ul className="rows">
            {considering.map((s) => (
              <li key={s.id} className="row considering">
                <Pick name={s.name} checked={selected.includes(s.id)} onChange={() => toggleSelected(s.id)} />
                <div className="what">
                  <button className="link name" onClick={() => setEditing(s)} aria-label={`${s.name}を編集`}>{s.name}</button>
                  {s.expense && <span className="tags"><span className="tag">定期の出費</span></span>}
                  {s.memo && <span className="meta memo">{s.memo}</span>}
                </div>
                <span className="price">{priceLabel(s)}</span>
                <button className="btn small" onClick={() => setJoining(s)} aria-label={`${s.name}：${s.expense ? "始めた" : "契約した"}`}>{s.expense ? "始めた" : "契約した"}</button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {canceled.length > 0 && (
        <details className="canceled">
          <summary>解約・やめたもの（{canceled.length}件）</summary>
          <ul className="rows">
            {canceled.map((s) => (
              <li key={s.id} className="row">
                <div className="what">
                  <button className="link name" onClick={() => setEditing(s)}>{s.name}</button>
                  <span className="meta">{priceLabel(s)}</span>
                </div>
                <button className="btn small" onClick={() => setCanceled(s.id, false)}>元に戻す</button>
              </li>
            ))}
          </ul>
        </details>
      )}

      <p className="meta">データはこの PC の中のファイルにだけ保存されます。</p>

      {selection.picked.length > 0 && (
        <section className="picked" aria-label="選んだものの合計">
          <div className="picked-sum" role="status">
            <span>選んだ{selection.picked.length}件の合計</span>
            {selection.totals.map((t) => (
              <span key={t.currency} className="picked-money">
                <span className="stat-num">{formatMoney(t.monthly, t.currency)}</span>／月
                <span className="meta">{formatMoney(t.yearly, t.currency)}／年</span>
              </span>
            ))}
            {selection.picked.some((s) => trials.some((i) => i.sub.id === s.id)) && (
              <span className="meta">無料期間中のものは、有料になったあとの額です</span>
            )}
          </div>
          <div className="actions">
            {selection.picked.length < selectable.length && (
              <button className="btn small" onClick={() => setSelected(selectable.map((s) => s.id))}>すべて選ぶ</button>
            )}
            <button className="btn small" onClick={() => setSelected([])}>選択を外す</button>
          </div>
        </section>
      )}

      {(joining ?? editing) && (
        <SubscriptionDialog
          key={joining?.id ?? (editing === "new" ? "new" : editing?.id)}
          initial={joining ?? (editing === "new" ? null : editing)}
          joining={joining !== null}
          today={today}
          onSave={save}
          onDelete={setDeleting}
          onClose={closeDialog}
        />
      )}
      {deleting && (
        <ConfirmDialog
          title={`「${deleting.name}」を削除しますか？`}
          text="この記録は元に戻せません。"
          action="削除する"
          onConfirm={() => remove(deleting)}
          onClose={() => setDeleting(null)}
        />
      )}
    </main>
  );
}

/** いちばん大事なこと。もうすぐ終わる無料期間があればそれを、なければ次の更新を出す。 */
function Headline({ item, otherTrials }: { item: Item | undefined; otherTrials: number }) {
  if (!item) {
    return (
      <div className="headline">
        <p className="count-text">次の支払いはありません</p>
        <p className="meta">サブスクを追加すると、お金がかかる日までの日数がここに出ます。</p>
      </div>
    );
  }
  const { sub, state } = item;
  const trial = state.kind === "trial";
  const now = state.daysLeft === 0;
  return (
    <div className="headline">
      <p>
        <strong>{sub.name}</strong>
        {trial ? (now ? "が有料になる日" : "が有料になるまで") : `の${sub.expense ? "支払い" : "更新"}${now ? "日" : "まで"}`}
      </p>
      {now ? <p className="count-text">今日</p> : <p className="count">{state.daysLeft}<span className="count-unit">日</span></p>}
      <p className="meta">{formatDate(state.nextDate)} {trial ? "から" : "に"} {priceLabel(sub)}</p>
      {trial && (
        <p className="deadline">
          {now
            ? "続けないなら、すぐに解約の条件を確かめてください。"
            : `続けないなら ${formatDate(addDays(state.nextDate, -1))} までに解約`}
        </p>
      )}
      {otherTrials > 0 && <p className="meta">ほかに無料期間中のものが{otherTrials}件</p>}
    </div>
  );
}

function Stat({ label, note, totals, field }: { label: string; note: string; totals: Total[]; field: "monthly" | "yearly" }) {
  const shown = totals.length ? totals : [{ currency: "JPY" as const, monthly: 0, yearly: 0 }];
  return (
    <div className="stat">
      <p className="stat-label">{label}</p>
      {shown.map((t) => <p key={t.currency} className="stat-num">{formatMoney(t[field], t.currency)}</p>)}
      <p className="meta">{note}</p>
    </div>
  );
}

/** 合計に入れるものを選ぶ四角 */
function Pick({ name, checked, onChange }: { name: string; checked: boolean; onChange: () => void }) {
  return (
    <label className="pick">
      <input type="checkbox" checked={checked} onChange={onChange} aria-label={`${name}を合計に入れる`} />
    </label>
  );
}

type TicketProps = { item: Item; torn: boolean; selected: boolean; onSelect: () => void; onEdit: () => void; onToggle: () => void };

/** 1件を1枚の券にする。「解約した」で半券が切り取られ、その場で元に戻せる。 */
function Ticket({ item: { sub, state }, torn, selected, onSelect, onEdit, onToggle }: TicketProps) {
  const trial = state.kind === "trial";
  const page = sub.expense ? null : cancelPageOf(sub);
  const stop = sub.expense ? "やめた" : "解約した";
  return (
    <li className={`ticket${state.soon && !torn ? " soon" : ""}${torn ? " torn" : ""}`}>
      <div className="ticket-main">
        {torn ? <span /> : <Pick name={sub.name} checked={selected} onChange={onSelect} />}
        <div className="when">
          <span className="days">{torn ? (sub.expense ? "やめた" : "解約済み") : state.daysLeft === 0 ? "今日" : `あと${state.daysLeft}日`}</span>
          <span className="meta">{formatDate(state.nextDate)} {trial ? "に有料" : sub.expense ? "に払う" : "に更新"}</span>
        </div>
        <div className="what">
          <button className="link name" onClick={onEdit} aria-label={`${sub.name}を編集`}>{sub.name}</button>
          {torn ? (
            <span className="meta">{sub.expense ? "合計から外しました。" : "この画面の記録だけです。解約の手続きは、サービスのページで行ってください。"}</span>
          ) : (
            <>
              <span className="tags">
                {trial && <span className="tag trial">無料期間中</span>}
                {state.justStarted && <span className="tag trial">無料が終わり、有料になりました</span>}
                {state.soon && <span className="tag">もうすぐ</span>}
                {sub.expense && <span className="tag">定期の出費</span>}
                {sub.category && <span className="tag">{sub.category}</span>}
              </span>
              {sub.memo && <span className="meta memo">{sub.memo}</span>}
            </>
          )}
          {page && (
            <span className="meta">
              <a className="link" href={page.url} target="_blank" rel="noopener noreferrer" aria-label={`${sub.name}の${page.label}（新しいタブ）`}>{page.label}</a>
              {page.steps && ` ${page.steps}`}
            </span>
          )}
        </div>
        <span className="price">{priceLabel(sub)}</span>
      </div>
      <div className="stub">
        <button onClick={onToggle} aria-label={torn ? `${sub.name}を元に戻す` : `${sub.name}：${stop}`}>
          {torn ? "元に戻す" : stop}
        </button>
      </div>
    </li>
  );
}
