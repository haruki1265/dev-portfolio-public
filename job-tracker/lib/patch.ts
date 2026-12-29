// 「企業研究の追加ファイル」を、今のデータに上乗せする。
// AI（就活エージェント）が初任給・福利厚生などを調べて、出典つきでこの形のファイルを作る。
// 会社の一覧ごと置き換える通常の読み込みと違い、今の選考状況・締切・メモは消さない。

import { parseFacts, type FactId, type Research } from "./research";
import { normalizeName, SHOKUBA_SOURCE } from "./shokuba";
import type { AppData, Company } from "./types";

export type ResearchPatchItem = {
  name: string;
  corporateNumber: string;
  facts: Research["facts"];
};

export type ResearchPatch = { version: 1; kind: "research-patch"; items: ResearchPatchItem[] };

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

export function isResearchPatch(raw: unknown): boolean {
  return isObject(raw) && raw.kind === "research-patch";
}

export function parseResearchPatch(raw: unknown): ResearchPatch {
  if (!isObject(raw) || raw.version !== 1 || raw.kind !== "research-patch" || !Array.isArray(raw.items)) {
    throw new Error("企業研究の追加ファイルではありません");
  }
  const items: ResearchPatchItem[] = [];
  for (const it of raw.items) {
    if (!isObject(it)) continue;
    const name = typeof it.name === "string" ? it.name.trim() : "";
    const corp = typeof it.corporateNumber === "string" ? it.corporateNumber.normalize("NFKC").replace(/\D/g, "") : "";
    const facts = parseFacts(it.facts);
    if ((!name && corp.length !== 13) || Object.keys(facts).length === 0) continue;
    items.push({ name, corporateNumber: corp.length === 13 ? corp : "", facts });
  }
  return { version: 1, kind: "research-patch", items };
}

/**
 * 新しく取ってきた項目を、今の企業研究に重ねる。
 * - "overwrite"（AI の追加ファイルなど）は、新しい値で上書きする
 * - mode が "shokuba" のときは、それ以外（自分で入れた・AI が調べた）の値を上書きしない
 */
export function mergeFacts(
  current: Research["facts"],
  incoming: Research["facts"],
  mode: "overwrite" | "shokuba" = "overwrite",
): Research["facts"] {
  const out = { ...current };
  for (const [id, fact] of Object.entries(incoming) as [FactId, NonNullable<Research["facts"][FactId]>][]) {
    const now = out[id];
    if (mode === "shokuba" && now && !now.source.startsWith(SHOKUBA_SOURCE)) continue;
    out[id] = fact;
  }
  return out;
}

export type MergeResult = { data: AppData; updated: string[]; notFound: string[] };

/** 法人番号が同じ会社、なければ名前（表記ゆれをならしたもの）が同じ会社に重ねる */
export function applyResearchPatch(data: AppData, patch: ResearchPatch, now = new Date().toISOString()): MergeResult {
  const updated: string[] = [];
  const notFound: string[] = [];
  const companies: Company[] = data.companies.map((c) => ({ ...c }));
  for (const item of patch.items) {
    const target =
      (item.corporateNumber && companies.find((c) => c.research.corporateNumber === item.corporateNumber)) ||
      (item.name && companies.find((c) => normalizeName(c.name) === normalizeName(item.name)));
    if (!target) {
      notFound.push(item.name || item.corporateNumber);
      continue;
    }
    target.research = {
      corporateNumber: target.research.corporateNumber || item.corporateNumber,
      linkedName: target.research.linkedName,
      facts: mergeFacts(target.research.facts, item.facts),
    };
    target.updatedAt = now;
    updated.push(target.name);
  }
  return { data: { ...data, companies }, updated, notFound };
}

/** 取り込み済みかどうかを覚えるための印（ファイル名と更新日時。AI が同じファイルを書き直したら、もう一度取り込む） */
export function patchFileKey(f: { file: string; modifiedAt: string }): string {
  return `${f.file}@${f.modifiedAt}`;
}

/** まだ取り込んでいないファイルを、古い順に返す */
export function newPatchFiles<T extends { file: string; modifiedAt: string }>(files: T[], imported: Iterable<string>): T[] {
  const done = new Set(imported);
  return files
    .filter((f) => !done.has(patchFileKey(f)))
    .sort((a, b) => a.modifiedAt.localeCompare(b.modifiedAt) || a.file.localeCompare(b.file));
}
