import { parseResearch } from "./research";
import { CRITERIA, STAGES, type AiScore, type AppData, type Company, type Deadline, type Ratings } from "./types";

/**
 * 保存の仕組み。今はブラウザの localStorage に保存する（データはこの端末から外に出ない）。
 * あとでクラウド（Supabase など）に移すときは、この型を満たす別の実装に差し替える。
 */
export interface Store {
  load(): AppData;
  save(data: AppData): void;
}

export const STORAGE_KEY = "job-tracker:v1";
export const BROKEN_KEY_PREFIX = "job-tracker:v1:unreadable:";

export function emptyData(): AppData {
  return { version: 1, companies: [] };
}

const STAGE_IDS = new Set<string>(STAGES.map((s) => s.id));
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function str(v: unknown, fallback = ""): string {
  return typeof v === "string" ? v : fallback;
}

function parseRatings(v: unknown): Ratings {
  const out: Ratings = {};
  if (!isObject(v)) return out;
  for (const c of CRITERIA) {
    const r = v[c.id];
    if (typeof r === "number" && Number.isInteger(r) && r >= 1 && r <= 5) out[c.id] = r;
  }
  return out;
}

/** AI の評価。点は 0〜配点の数（小数も可）。1項目も読めなければ null。 */
export function parseAiScore(v: unknown): AiScore | null {
  if (!isObject(v) || !isObject(v.points)) return null;
  const points: AiScore["points"] = {};
  let n = 0;
  for (const c of CRITERIA) {
    const p = v.points[c.id];
    if (typeof p === "number" && Number.isFinite(p) && p >= 0 && p <= c.weight) {
      points[c.id] = p;
      n += 1;
    }
  }
  if (n === 0) return null;
  return { points, source: str(v.source), asOf: DATE_RE.test(str(v.asOf)) ? str(v.asOf) : "" };
}

function parseDeadline(v: unknown): Deadline | null {
  if (!isObject(v)) return null;
  const id = str(v.id);
  const date = str(v.date);
  if (!id || !DATE_RE.test(date)) return null;
  return { id, title: str(v.title), date, done: v.done === true };
}

function parseCompany(v: unknown): Company | null {
  if (!isObject(v)) return null;
  const id = str(v.id);
  const name = str(v.name).trim();
  if (!id || !name) return null;
  const stage = STAGE_IDS.has(str(v.stage)) ? (v.stage as Company["stage"]) : "interested";
  const deadlines = Array.isArray(v.deadlines)
    ? v.deadlines.map(parseDeadline).filter((d): d is Deadline => d !== null)
    : [];
  const now = new Date().toISOString();
  return {
    id,
    name,
    role: str(v.role),
    group: str(v.group).trim(), // 分類の欄がない古いデータは「分類なし」
    stage,
    memo: str(v.memo),
    ratings: parseRatings(v.ratings),
    aiScore: parseAiScore(v.aiScore), // AI の評価の欄がない前のデータは null
    research: parseResearch(v.research), // 企業研究の欄がない前のデータは空として読む
    deadlines,
    createdAt: str(v.createdAt, now),
    updatedAt: str(v.updatedAt, now),
  };
}

/**
 * 保存されていた文字列（または読み込んだファイル）を AppData に直す。
 * 壊れた項目は捨て、読める会社だけを残す。全体が読めなければ例外を投げる。
 */
export function parseData(text: string): AppData {
  const raw: unknown = JSON.parse(text);
  if (!isObject(raw) || raw.version !== 1 || !Array.isArray(raw.companies)) {
    throw new Error("このアプリのデータではありません");
  }
  const companies = raw.companies.map(parseCompany).filter((c): c is Company => c !== null);
  return { version: 1, companies };
}

export function createLocalStore(storage: Pick<Storage, "getItem" | "setItem">): Store {
  return {
    load() {
      const text = storage.getItem(STORAGE_KEY);
      if (!text) return emptyData();
      try {
        return parseData(text);
      } catch {
        // 読めないデータで画面が止まらないようにする。次の保存で上書きされないよう、元の文字列は別の名前で控えておく。
        storage.setItem(`${BROKEN_KEY_PREFIX}${Date.now()}`, text);
        console.warn("保存データを読めませんでした。控えを残して、空の状態で始めます。");
        return emptyData();
      }
    },
    save(data) {
      storage.setItem(STORAGE_KEY, JSON.stringify(data));
    },
  };
}

export function newId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);
}
