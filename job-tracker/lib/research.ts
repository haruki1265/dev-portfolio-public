// 企業研究の項目。数字には必ず「出典・いつの情報か・確かさ」を付ける。

export const FACTS = [
  { id: "avgSalary", label: "平均年収", hint: "例：923万円（有報・2025年3月期）" },
  { id: "startingSalary", label: "初任給", hint: "例：学部卒 月30万円（固定残業代なし）" },
  { id: "benefits", label: "福利厚生", hint: "例：家賃補助3万円、リモート可" },
  { id: "employees", label: "従業員数", hint: "" },
  { id: "avgAge", label: "平均年齢", hint: "" },
  { id: "avgTenure", label: "平均勤続年数", hint: "" },
  { id: "overtime", label: "月平均残業", hint: "" },
  { id: "paidLeave", label: "有給取得", hint: "" },
  { id: "newGradAttrition", label: "新卒の離職率（直近3年度）", hint: "" },
  { id: "retention10", label: "採用10年前後の定着率", hint: "" },
  { id: "parentalLeave", label: "育休取得率", hint: "" },
  { id: "femaleManagers", label: "女性管理職比率", hint: "" },
] as const;

export type FactId = (typeof FACTS)[number]["id"];

/** ✅ 一次情報で確認 ／ 🟡 複数の二次情報 ／ ⚠️ 1つの情報源・未確認 */
export const CONFIDENCES = ["✅", "🟡", "⚠️"] as const;
export type Confidence = (typeof CONFIDENCES)[number] | "";

export type Fact = {
  value: string; // 表示する値（単位や条件も含めて文字で持つ）
  source: string; // 出典の名前
  url: string; // 出典の URL（なければ空）
  asOf: string; // いつの情報か（YYYY-MM-DD、分からなければ空）
  confidence: Confidence;
};

export type Research = {
  corporateNumber: string; // 法人番号（13桁）。しょくばらぼ・EDINET と結び付けるのに使う
  linkedName: string; // 結び付けた法人の正式な名前（「CTC」が別の会社に結び付いていないかを人が確かめるため）
  facts: Partial<Record<FactId, Fact>>;
};

export function emptyResearch(): Research {
  return { corporateNumber: "", linkedName: "", facts: {} };
}

/**
 * 並べ替え用に、値の文字から最初の数字を取り出す（「1,232万円」→1232、「男性69.5%／女性69.4%」→69.5）。
 * 数字がなければ null。
 */
export function leadingNumber(value: string): number | null {
  const m = /-?\d[\d,]*(\.\d+)?/.exec(value.normalize("NFKC"));
  if (!m) return null;
  const n = Number(m[0].replace(/,/g, ""));
  return Number.isFinite(n) ? n : null;
}

const FACT_IDS = new Set<string>(FACTS.map((f) => f.id));
const CONF = new Set<string>(CONFIDENCES);

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}
const s = (v: unknown) => (typeof v === "string" ? v : "");

export function parseFact(v: unknown): Fact | null {
  if (!isObject(v)) return null;
  const value = s(v.value).trim();
  if (!value) return null;
  return {
    value,
    source: s(v.source),
    url: /^https?:\/\//.test(s(v.url)) ? s(v.url) : "",
    asOf: s(v.asOf),
    confidence: CONF.has(s(v.confidence)) ? (v.confidence as Confidence) : "",
  };
}

export function parseFacts(v: unknown): Research["facts"] {
  const out: Research["facts"] = {};
  if (!isObject(v)) return out;
  for (const [k, raw] of Object.entries(v)) {
    if (!FACT_IDS.has(k)) continue;
    const f = parseFact(raw);
    if (f) out[k as FactId] = f;
  }
  return out;
}

export function parseResearch(v: unknown): Research {
  if (!isObject(v)) return emptyResearch();
  const corp = s(v.corporateNumber).normalize("NFKC").replace(/\D/g, "");
  const ok = corp.length === 13;
  return { corporateNumber: ok ? corp : "", linkedName: ok ? s(v.linkedName) : "", facts: parseFacts(v.facts) };
}
