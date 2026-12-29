import { CRITERIA, type AiScore, type Company, type CriterionId, type Ratings } from "./types";

export type Score = {
  /** 付けた項目だけで 100 点満点に直した点。1つも付けていなければ null。 */
  total: number | null;
  /** 6項目のうち、点を付けた数 */
  rated: number;
};

/** 比較・カードに出す点。自分の評価が1項目でもあればそれを、なければ AI の評価を使う。 */
export type ShownScore = Score & { by: "self" | "ai" | null };

/**
 * 1〜5 の評価を、配点に合わせて 100 点満点にする。
 * 付けていない項目があるときは、付けた項目の配点の合計で割って 100 点に直す
 * （付けていない項目を 0 点として扱うと、まだ調べていない会社が不当に低くなるため）。
 */
export function scoreOf(ratings: Ratings): Score {
  let got = 0;
  let max = 0;
  let rated = 0;
  for (const c of CRITERIA) {
    const r = ratings[c.id];
    if (r === undefined) continue;
    const clamped = Math.min(5, Math.max(1, Math.round(r)));
    got += (c.weight * clamped) / 5;
    max += c.weight;
    rated += 1;
  }
  if (rated === 0) return { total: null, rated: 0 };
  return { total: Math.round((got / max) * 100), rated };
}

/**
 * AI の評価（配点そのままの点）を 100 点満点にする。1〜5 に丸めないので、元の合計点とずれない。
 * 付けていない項目は、自分の評価と同じく除いて計算する。
 */
export function aiScoreOf(ai: AiScore | null): Score {
  if (!ai) return { total: null, rated: 0 };
  let got = 0;
  let max = 0;
  let rated = 0;
  for (const c of CRITERIA) {
    const p = ai.points[c.id];
    if (p === undefined) continue;
    got += Math.min(c.weight, Math.max(0, p));
    max += c.weight;
    rated += 1;
  }
  if (rated === 0) return { total: null, rated: 0 };
  return { total: Math.round((got / max) * 100), rated };
}

/** 自分の評価を優先し、なければ AI の評価を出す。 */
export function shownScoreOf(c: Pick<Company, "ratings" | "aiScore">): ShownScore {
  const self = scoreOf(c.ratings);
  if (self.total !== null) return { ...self, by: "self" };
  const ai = aiScoreOf(c.aiScore);
  if (ai.total !== null) return { ...ai, by: "ai" };
  return { total: null, rated: 0, by: null };
}

/** 比較の表の1マスに出す値。自分の評価は 1〜5、AI の評価は 1〜5 に直して小数1桁（例：12/20 → 3.0）。 */
export function cellOf(c: Pick<Company, "ratings" | "aiScore">, id: CriterionId, by: ShownScore["by"]): string {
  if (by === "self") return c.ratings[id] === undefined ? "−" : String(c.ratings[id]);
  if (by === "ai") {
    const p = c.aiScore?.points[id];
    const weight = CRITERIA.find((cr) => cr.id === id)?.weight ?? 1;
    return p === undefined ? "−" : ((p / weight) * 5).toFixed(1);
  }
  return "−";
}

/** 比較の表に並べる順：点の高い順。点のない会社は後ろ、その中は名前順。 */
export function rankCompanies(companies: Company[]): { company: Company; score: ShownScore }[] {
  return companies
    .map((company) => ({ company, score: shownScoreOf(company) }))
    .sort((a, b) => {
      const at = a.score.total;
      const bt = b.score.total;
      if (at === null && bt === null) return a.company.name.localeCompare(b.company.name, "ja");
      if (at === null) return 1;
      if (bt === null) return -1;
      return bt - at || a.company.name.localeCompare(b.company.name, "ja");
    });
}
