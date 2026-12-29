import type { Card } from "./types";

export const ALL_FIELDS = "__all__";

/** 比べる前に、全角・半角と大文字・小文字の違いをならす。 */
export function normalize(text: string): string {
  return text.normalize("NFKC").toLowerCase();
}

/** 使われている分野（カードに出てきた順）。 */
export function fieldsOf(cards: Card[]): string[] {
  return [...new Set(cards.map((c) => c.field).filter(Boolean))];
}

/** 空白で区切った言葉を全部含むカードだけを残す。 */
export function filterCards(cards: Card[], query: string, field: string): Card[] {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  return cards.filter((c) => {
    if (field !== ALL_FIELDS && c.field !== field) return false;
    const text = normalize([c.term, c.field, c.problem, c.solution, c.mechanism, c.usage, c.myExplanation].join("\n"));
    return words.every((w) => text.includes(w));
  });
}
