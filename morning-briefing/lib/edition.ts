/** 1日分のブリーフィング（号）の形 */

/** verified＝一次情報で確認、multi＝複数の二次情報、single＝1つの情報源だけ */
export type Trust = "verified" | "multi" | "single";

export type Source = { label: string; url: string };

export type Item = {
  title: string;
  /** 元の記事や発表の日（YYYY-MM-DD）。分からなければ書かない */
  date?: string;
  detail: string;
  trust: Trust;
  /** どう使えるか（AI の提案） */
  howToUse?: string;
  sources: Source[];
};

export type Section = { key: string; title: string; items: Item[] };

export type Edition = {
  /** YYYY-MM-DD */
  date: string;
  headline: string;
  lead: string;
  sections: Section[];
  /** 事実として扱っていない情報 */
  unverified: string[];
  /** 取れなかったもの */
  gaps: string[];
};

export const TRUST: Record<Trust, { mark: string; label: string }> = {
  verified: { mark: "✅", label: "一次情報で確認" },
  multi: { mark: "🟡", label: "複数の二次情報" },
  single: { mark: "⚠️", label: "1つの情報源だけ・詳細不明" },
};

export function countByTrust(edition: Edition): Record<Trust, number> {
  const counts: Record<Trust, number> = { verified: 0, multi: 0, single: 0 };
  for (const section of edition.sections) for (const item of section.items) counts[item.trust] += 1;
  return counts;
}

/** 選んだ印の項目だけにする。空になった見出しは出さない */
export function filterByTrust(edition: Edition, trust: Trust | "all"): Section[] {
  if (trust === "all") return edition.sections;
  return edition.sections
    .map((section) => ({ ...section, items: section.items.filter((item) => item.trust === trust) }))
    .filter((section) => section.items.length > 0);
}

/** 保存する前の点検。問題の一覧を返す（空なら合格） */
export function checkEdition(edition: Edition): string[] {
  const problems: string[] = [];
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(edition.date);
  if (!validDate) problems.push("日付が YYYY-MM-DD の形ではない");
  const seen = new Set<string>();
  for (const section of edition.sections) {
    if (section.items.length === 0) problems.push(`「${section.title}」が空`);
    for (const item of section.items) {
      if (item.sources.length === 0 || item.sources.some((source) => !source.url.startsWith("https://"))) {
        problems.push(`「${item.title}」に出典の URL がない`);
      }
      if (item.trust === "multi" && item.sources.length < 2) {
        problems.push(`「${item.title}」は複数の情報で確認とあるのに、出典が1つしかない`);
      }
      if (validDate && item.date && item.date > edition.date) problems.push(`「${item.title}」の日付が号より後になっている`);
      for (const { url } of item.sources) {
        if (seen.has(url)) problems.push(`「${item.title}」の出典がほかの項目と重なっている`);
        seen.add(url);
      }
    }
  }
  return problems;
}
