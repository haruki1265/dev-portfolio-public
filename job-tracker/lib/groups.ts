import type { Company } from "./types";

/** 絞り込みの「すべて」と「分類なし」を表す値（会社の分類名とぶつからないよう、ふつうは使わない文字で始める） */
export const ALL_GROUPS = "\u0000all";
export const NO_GROUP = "\u0000none";

/**
 * 分類の一覧を、会社が登録された順（最初に出てきた順）で返す。
 * 読み込んだデータの並び（候補の順）を、そのまま分類の並びとして使うため。
 */
export function groupsOf(companies: Company[]): string[] {
  const seen = new Set<string>();
  for (const c of companies) if (c.group) seen.add(c.group);
  return [...seen];
}

export function filterByGroup(companies: Company[], filter: string): Company[] {
  if (filter === ALL_GROUPS) return companies;
  if (filter === NO_GROUP) return companies.filter((c) => !c.group);
  return companies.filter((c) => c.group === filter);
}
