"use client";

import { useEffect, useRef, useState } from "react";
import { GRADES, type Card, type Grade } from "@/lib/types";
import CardBody from "./CardBody";
import GradeMark from "./GradeMark";
import Icon from "./icons";

type Props = {
  cards: Card[]; // この回に出すカード（始めたときに決めた並び）
  lastGrades: Map<string, Grade>; // 始めたときの、前回の結果
  daysAfter: (card: Card, grade: Grade) => number; // この評価を付けたら、次は何日後か
  onGrade: (card: Card, grade: Grade, answer: string, saveAsMine: boolean) => void;
  onClose: () => void;
  onMore: (() => void) | null; // 今日の分がまだ残っているとき、続ける
};

// 左から「できない・あやしい・できた」の順に並べる
const BUTTONS = [...GRADES].reverse();

export default function ReviewSession({ cards, lastGrades, daysAfter, onGrade, onClose, onMore }: Props) {
  const [grades, setGrades] = useState<Grade[]>([]);
  const [answer, setAnswer] = useState("");
  const [open, setOpen] = useState(false);
  const [saveAsMine, setSaveAsMine] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const card = cards[grades.length];

  // カードが変わったら見出しに移る（読み上げとキーボード操作のため）
  useEffect(() => {
    heading.current?.focus();
  }, [grades.length]);

  if (!card) {
    return (
      <section className="session done">
        <h1 ref={heading} tabIndex={-1}>{grades.length}枚の復習が終わりました</h1>
        <dl className="facts">
          {GRADES.map((g) => (
            <div key={g.id}><dt>{g.label}</dt><dd>{grades.filter((x) => x === g.id).length}<span>枚</span></dd></div>
          ))}
        </dl>
        <div className="row">
          <button className="btn primary big-btn" onClick={onClose}>今日の画面に戻る</button>
          {onMore && <button className="btn big-btn" onClick={onMore}>残りも続ける</button>}
        </div>
      </section>
    );
  }

  function reveal() {
    // まだ自分の説明がないカードなら、いま書いた説明を保存する案を最初に選んでおく
    setSaveAsMine(!card.myExplanation);
    setOpen(true);
  }

  function grade(g: Grade) {
    const text = answer.trim();
    onGrade(card, g, text, saveAsMine && text !== "");
    setGrades([...grades, g]);
    setAnswer("");
    setOpen(false);
  }

  return (
    <section className="session">
      <div className="session-head">
        <button className="icon-btn" onClick={onClose} aria-label="ここでやめる"><Icon name="close" size={20} /></button>
        <div className="progress" aria-hidden="true">
          {cards.map((c, i) => <span key={c.id} className={i <= grades.length ? "on" : ""} />)}
        </div>
        <p>{grades.length + 1} / {cards.length}<span className="sr">枚目</span></p>
      </div>
      <div className="question">
        <p className="hint">{card.field && `${card.field} ・ `}前回：<GradeMark grade={lastGrades.get(card.id)} /></p>
        <h1 ref={heading} tabIndex={-1}>{card.term}</h1>
      </div>
      {!open ? (
        <>
          <label className="field">
            自分の言葉で説明する
            <textarea rows={6} value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder="何に困っていて、どう解決するもの？（声に出すだけなら、空のままでよい）" />
          </label>
          <button className="btn primary big-btn wide" onClick={reveal}>答えを見る</button>
        </>
      ) : (
        <>
          {answer.trim() && (
            <div className="mine">
              <p className="label">いま書いた説明</p>
              <p className="pre">{answer.trim()}</p>
              <label className="inline">
                <input type="checkbox" checked={saveAsMine} onChange={(e) => setSaveAsMine(e.target.checked)} />
                カードの「自分の言葉での説明」に{card.myExplanation ? "上書きする" : "保存する"}
              </label>
            </div>
          )}
          {card.myExplanation && (
            <div className="mine">
              <p className="label">前に書いた自分の説明</p>
              <p className="pre">{card.myExplanation}</p>
            </div>
          )}
          <CardBody card={card} />
          <div className="grades" role="group" aria-label="どのくらい説明できたか">
            {BUTTONS.map((g) => {
              const days = daysAfter(card, g.id);
              return (
                <button key={g.id} className={`btn ${g.id === "good" ? "primary" : ""}`} onClick={() => grade(g.id)}>
                  {g.label}
                  <span>{days === 1 ? "明日" : `${days}日後`}</span>
                </button>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
