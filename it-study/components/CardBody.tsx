import type { Card } from "@/lib/types";

const PARTS = [
  { key: "problem", label: "課題" },
  { key: "solution", label: "解決策" },
  { key: "mechanism", label: "仕組み" },
  { key: "usage", label: "使われ方" },
] as const;

/** カードの中身（復習の答えと、一覧で開いたときの両方で使う）。空の欄は出さない。 */
export default function CardBody({ card }: { card: Card }) {
  return (
    <dl className="parts">
      {PARTS.filter((p) => card[p.key]).map((p) => (
        <div key={p.key} className="part">
          <dt>{p.label}</dt>
          <dd>{card[p.key]}</dd>
        </div>
      ))}
      {card.reference && (
        <div className="part ref">
          <dt>出典</dt>
          <dd>
            {/^https?:\/\//.test(card.reference) ? (
              <a href={card.reference} target="_blank" rel="noreferrer">{card.reference}</a>
            ) : (
              card.reference
            )}
          </dd>
        </div>
      )}
    </dl>
  );
}
