// 厚労省「しょくばらぼ」（職場情報総合サイト）の CSV から作った索引を扱う。
// 索引は scripts/build-shokuba-index.mjs が作る。ここは画面とサーバーの両方から使う、計算だけの部分。

import type { Fact, FactId, Research } from "./research";

/** 索引の1行に入れる列の順番。scripts/build-shokuba-index.mjs と同じ順にする。 */
export const SHOKUBA_COLUMNS = [
  "corporateNumber", // 法人番号
  "name", // 企業名
  "employees", // 企業規模（例：2101人）
  "homepage", // 企業ホームページ
  "newGradHired", // 新卒者の採用（男女計、前年度/2年度前/3年度前）例：10/12/8人
  "newGradLeft", // そのうちの離職者数 例：0/1/2人
  "tenureRegular", // 正社員の平均継続勤務年数
  "tenureMale", // 男女の平均継続勤務年数（男性）
  "tenureFemale", // 同（女性）
  "avgAge", // 従業員の平均年齢
  "overtimeYouth", // 月平均所定外労働時間（若者サイト）
  "overtimeAll", // 対象労働者全体の月平均の法定時間外・休日労働時間（女性サイト）
  "leaveDays", // 正社員の有給休暇取得日数
  "leaveRate", // 年次有給休暇取得率（全体）
  "leaveRateByGroup", // 年次有給休暇取得率（雇用管理区分・一覧）
  "retention10Male", // 男女別採用10年前後の継続雇用割合（男性）
  "retention10Female", // 同（女性）
  "parentalLeaveMale", // 育児休業取得率（男性）
  "parentalLeaveFemale", // 育児休業取得率（女性）
  "femaleManagers", // 管理職に占める女性の割合
  "updatedAt", // 更新日時
] as const;

export type ShokubaKey = (typeof SHOKUBA_COLUMNS)[number];
export type ShokubaRow = Record<ShokubaKey, string>;

export type ShokubaIndex = {
  source: string; // 元の CSV のファイル名
  builtAt: string;
  rows: string[][]; // 各行は SHOKUBA_COLUMNS の順
};

export const SHOKUBA_SOURCE = "しょくばらぼ（厚労省・職場情報総合サイト）";
export const SHOKUBA_URL = "https://shokuba.mhlw.go.jp/";

export function toRow(cells: string[]): ShokubaRow {
  const row = {} as ShokubaRow;
  SHOKUBA_COLUMNS.forEach((k, i) => (row[k] = cells[i] ?? ""));
  return row;
}

/** 会社名を比べやすい形にする：全角英数を半角に、小文字に、法人の種類や空白・記号を取る */
export function normalizeName(name: string): string {
  return name
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[（(][^）)]*[）)]/g, "") // 括弧の中（例：（スタートアップ））
    .replace(/株式会社|有限会社|合同会社|合資会社|合名会社|一般社団法人|一般財団法人|\(株\)|㈱/g, "")
    .replace(/[\s・.,、。'’\-－ー_&＆]/g, "");
}

function employeesOf(row: ShokubaRow): number {
  const m = /\d+/.exec(row.employees.replace(/,/g, ""));
  return m ? Number(m[0]) : 0;
}

export type ShokubaHit = {
  corporateNumber: string;
  name: string;
  employees: string;
  homepage: string;
  /** 取れる項目の数（候補を選ぶときの目安） */
  factCount: number;
  facts: Research["facts"];
};

/**
 * 会社名で探す。完全に同じ名前 → 前方一致 → 部分一致 の順。同じ順位の中では従業員の多い順
 * （「リクルート」で子会社より本体が上に来やすくするため）。
 */
export function searchShokuba(rows: string[][], query: string, limit = 8): ShokubaHit[] {
  const q = normalizeName(query);
  if (q.length < 2) return [];
  const scored: { rank: number; size: number; row: ShokubaRow }[] = [];
  for (const cells of rows) {
    const n = normalizeName(cells[1] ?? "");
    let rank = -1;
    if (n === q) rank = 0;
    else if (n.startsWith(q)) rank = 1;
    else if (n.includes(q)) rank = 2;
    if (rank < 0) continue;
    const row = toRow(cells);
    scored.push({ rank, size: employeesOf(row), row });
  }
  scored.sort((a, b) => a.rank - b.rank || b.size - a.size);
  return scored.slice(0, limit).map(({ row }) => toHit(row));
}

function toHit(row: ShokubaRow): ShokubaHit {
  const facts = factsFromShokuba(row);
  return {
    corporateNumber: row.corporateNumber,
    name: row.name,
    employees: row.employees,
    homepage: row.homepage,
    factCount: Object.keys(facts).length,
    facts,
  };
}

/** 法人番号で1社を引く（一度選んだ会社の数字を、新しい CSV で取り直すときに使う） */
export function lookupShokuba(rows: string[][], corporateNumber: string): ShokubaHit | null {
  const cells = rows.find((r) => r[0] === corporateNumber);
  return cells ? toHit(toRow(cells)) : null;
}

/**
 * 自動で1社に決めてよいか：会社名を整えたものが完全に同じ候補が、ちょうど1つのときだけ。
 * 「リクルート」のように子会社がたくさん出る名前は、人に選んでもらう。
 */
export function exactMatch(hits: ShokubaHit[], name: string): ShokubaHit | null {
  const q = normalizeName(name);
  const same = hits.filter((h) => normalizeName(h.name) === q);
  return same.length === 1 ? same[0] : null;
}

/** 「10/12/8人」→ [10, 12, 8]。形が違えば null */
export function splitYears(v: string): number[] | null {
  const t = v.normalize("NFKC").replace(/人/g, "").trim();
  if (!t) return null;
  const parts = t.split("/").map((x) => Number(x.trim()));
  return parts.length > 0 && parts.every((n) => Number.isFinite(n) && n >= 0) ? parts : null;
}

/**
 * 新卒の採用者数と離職者数（各3年度）から、離職した割合を出す。
 * しょくばらぼの「新卒者の採用・定着状況」は、各年度に採用した人のうち、何人がやめたかを出している。
 */
export function newGradAttrition(hired: string, left: string): { rate: number; hired: number; left: number } | null {
  const h = splitYears(hired);
  const l = splitYears(left);
  if (!h || !l || h.length !== l.length) return null;
  const sumH = h.reduce((a, b) => a + b, 0);
  const sumL = l.reduce((a, b) => a + b, 0);
  if (sumH === 0) return null;
  return { rate: Math.round((sumL / sumH) * 1000) / 10, hired: sumH, left: sumL };
}

function both(male: string, female: string): string {
  if (male && female) return `男性${male}／女性${female}`;
  if (male) return `男性${male}`;
  if (female) return `女性${female}`;
  return "";
}

/** 索引の1行を、アプリの企業研究の項目に直す。値のない項目は入れない。 */
export function factsFromShokuba(row: ShokubaRow): Research["facts"] {
  const asOf = /^\d{4}-\d{2}-\d{2}/.exec(row.updatedAt)?.[0] ?? "";
  const fact = (value: string, note = ""): Fact => ({
    value: value + note,
    source: `${SHOKUBA_SOURCE}・企業の自己申告`,
    url: SHOKUBA_URL,
    asOf,
    confidence: "✅",
  });
  const out: Partial<Record<FactId, Fact>> = {};
  const put = (id: FactId, value: string, note = "") => {
    if (value.trim()) out[id] = fact(value.trim(), note);
  };

  put("employees", row.employees);
  put("avgAge", row.avgAge);
  if (row.tenureRegular) put("avgTenure", row.tenureRegular, "（正社員）");
  else put("avgTenure", both(row.tenureMale, row.tenureFemale));
  if (row.overtimeAll) put("overtime", row.overtimeAll, "（法定時間外＋休日労働）");
  else put("overtime", row.overtimeYouth, "（所定外労働）");
  const rate = row.leaveRate || row.leaveRateByGroup;
  if (rate && row.leaveDays) put("paidLeave", `${rate}（正社員 年${row.leaveDays}）`);
  else if (rate) put("paidLeave", rate, "（取得率）");
  else put("paidLeave", row.leaveDays, "（正社員の年間取得日数）");
  const att = newGradAttrition(row.newGradHired, row.newGradLeft);
  if (att) put("newGradAttrition", `${att.rate}%`, `（直近3年度の新卒 ${att.hired}人中 ${att.left}人が離職）`);
  put("retention10", both(row.retention10Male, row.retention10Female));
  put("parentalLeave", both(row.parentalLeaveMale, row.parentalLeaveFemale));
  put("femaleManagers", row.femaleManagers);
  return out;
}
