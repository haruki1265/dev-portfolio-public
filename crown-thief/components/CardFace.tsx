import type { Card } from "@/lib/game";

export const CARD_NAME: Record<Card, string> = { king: "王様", town: "町人", slave: "奴隷" };

/** 札の絵。線と面だけの自作の図形 */
export function CardIcon({ card }: { card: Card }) {
  return (
    <svg className="card-icon" viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">
      {card === "king" && (
        <>
          <path d="M8 20 L20 33 L32 12 L44 33 L56 20 L51 50 H13 Z" fill="var(--accent)" />
          <path d="M22 42 H42" />
        </>
      )}
      {card === "town" && (
        <>
          <path d="M8 26 H56" />
          <path d="M19 26 C19 6 45 6 45 26" fill="var(--hole, var(--bg))" />
          <path d="M20 26 V34 A12 12 0 0 0 44 34 V26" />
          <path d="M10 58 C12 48 52 48 54 58" />
        </>
      )}
      {card === "slave" && (
        <>
          <circle cx="23" cy="42" r="16" fill="currentColor" />
          <path d="M16 38 A8 8 0 0 1 22 33" stroke="var(--hole, var(--bg))" />
          <rect x="33" y="19" width="16" height="10" rx="5" transform="rotate(-45 41 24)" />
          <rect x="43" y="9" width="16" height="10" rx="5" transform="rotate(-45 51 14)" />
        </>
      )}
    </svg>
  );
}

export function CardFace({ card }: { card: Card }) {
  return (
    <span className="face">
      <CardIcon card={card} />
      <span className="face-name">{CARD_NAME[card]}</span>
    </span>
  );
}
