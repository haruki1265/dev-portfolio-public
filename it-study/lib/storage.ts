import { normalize } from "./cards";
import { isDate } from "./dates";
import { SAMPLE_CARDS } from "./samples";
import { GRADES, type AppData, type Card, type Grade, type Review } from "./types";

/**
 * 保存の仕組み。今はブラウザの localStorage に保存する（データはこの端末から外に出ない）。
 * あとで PC とスマホの同期を足すときは、この型を満たす別の実装に差し替える。
 */
export interface Store {
  /** recovered は「保存データが読めず、控えを残して空で始めた」とき true。 */
  load(): { data: AppData; recovered: boolean };
  save(data: AppData): void;
}

export const STORAGE_KEY = "it-study:v1";
export const BROKEN_KEY_PREFIX = "it-study:v1:unreadable:";

const GRADE_IDS = new Set<string>(GRADES.map((g) => g.id));
/** 日時が書かれていないカードは「いちばん古い」扱いにする（今あるカードを上書きしないため）。 */
const OLDEST = new Date(0).toISOString();

export function newId(): string {
  // randomUUID は https か localhost でしか使えない（スマホから PC の IP で開いたときなどは無い）
  return typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function str(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

/** 日時を ISO 形式にそろえる（文字のまま新しさを比べるため）。読めなければ null。 */
function isoTime(v: unknown): string | null {
  const ms = Date.parse(str(v));
  return Number.isNaN(ms) ? null : new Date(ms).toISOString();
}

function parseCard(v: unknown): Card | null {
  if (!isObject(v)) return null;
  const term = str(v.term);
  if (!term) return null;
  const createdAt = isoTime(v.createdAt) ?? OLDEST;
  return {
    id: str(v.id) || newId(),
    term,
    field: str(v.field),
    problem: str(v.problem),
    solution: str(v.solution),
    mechanism: str(v.mechanism),
    usage: str(v.usage),
    myExplanation: str(v.myExplanation),
    reference: str(v.reference),
    createdAt,
    updatedAt: isoTime(v.updatedAt) ?? createdAt,
  };
}

function parseReview(v: unknown): Review | null {
  if (!isObject(v)) return null;
  const id = str(v.id);
  const cardId = str(v.cardId);
  const date = str(v.date);
  const at = isoTime(v.at);
  const grade = str(v.grade);
  if (!id || !cardId || !isDate(date) || !at || !GRADE_IDS.has(grade)) return null;
  return { id, cardId, date, at, grade: grade as Grade, answer: str(v.answer) };
}

function uniqueById<T extends { id: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  return items.filter((x) => !seen.has(x.id) && seen.add(x.id));
}

/**
 * 保存されていた文字列（または読み込んだファイル）を AppData に直す。
 * 壊れた項目は捨て、読めるものだけを残す。全体が読めなければ例外を投げる。
 */
export function parseData(text: string): AppData {
  const raw: unknown = JSON.parse(text);
  if (!isObject(raw) || raw.version !== 1 || !Array.isArray(raw.cards)) {
    throw new Error("このアプリのデータではありません");
  }
  const cards = uniqueById(raw.cards.map(parseCard).filter((c) => c !== null));
  const ids = new Set(cards.map((c) => c.id));
  const rawReviews = Array.isArray(raw.reviews) ? raw.reviews : [];
  const reviews = uniqueById(rawReviews.map(parseReview).filter((r) => r !== null)).filter((r) => ids.has(r.cardId));
  return { version: 1, cards, reviews };
}

const sameTermKey = (c: Card) => JSON.stringify([normalize(c.term), normalize(c.field)]);

/**
 * 読み込んだデータを、今のデータに足す（置き換えない）。
 * 同じカード（id が同じ、または用語と分野が同じ）は更新日時の新しいほうを残し、記録は両方を合わせる。
 */
export function mergeData(current: AppData, incoming: AppData) {
  const cards = [...current.cards];
  const indexById = new Map(cards.map((c, i) => [c.id, i]));
  const indexByTerm = new Map(cards.map((c, i) => [sameTermKey(c), i]));
  const idMap = new Map<string, string>(); // 読み込んだカードの id → 今のカードの id
  let added = 0;
  let updated = 0;

  for (const c of incoming.cards) {
    const i = indexById.get(c.id) ?? indexByTerm.get(sameTermKey(c));
    if (i === undefined) {
      indexById.set(c.id, cards.length);
      indexByTerm.set(sameTermKey(c), cards.length);
      cards.push(c);
      added += 1;
      continue;
    }
    const mine = cards[i];
    idMap.set(c.id, mine.id);
    if (c.updatedAt > mine.updatedAt) {
      // 自分で書いた説明は、空の欄で消さない
      cards[i] = { ...c, id: mine.id, createdAt: mine.createdAt, myExplanation: c.myExplanation || mine.myExplanation };
      updated += 1;
    }
  }

  const reviews = uniqueById([
    ...current.reviews,
    ...incoming.reviews.map((r) => ({ ...r, cardId: idMap.get(r.cardId) ?? r.cardId })),
  ]);
  const data: AppData = { version: 1, cards, reviews };
  return { data, added, updated, reviews: reviews.length - current.reviews.length };
}

export function createLocalStore(storage: Pick<Storage, "getItem" | "setItem">): Store {
  return {
    load() {
      const text = storage.getItem(STORAGE_KEY);
      if (text === null) return { data: { version: 1, cards: SAMPLE_CARDS, reviews: [] }, recovered: false }; // 初めて開いたとき
      try {
        return { data: parseData(text), recovered: false };
      } catch {
        // 読めないデータで画面が止まらないようにする。元の文字列は別の名前で控えてから、空のデータに置き換える。
        storage.setItem(`${BROKEN_KEY_PREFIX}${Date.now()}`, text);
        const data: AppData = { version: 1, cards: [], reviews: [] };
        storage.setItem(STORAGE_KEY, JSON.stringify(data));
        return { data, recovered: true };
      }
    },
    save(data) {
      storage.setItem(STORAGE_KEY, JSON.stringify(data));
    },
  };
}
