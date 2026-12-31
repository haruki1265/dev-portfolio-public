/**
 * 運用の記録。保管しているブリーフィングのファイル32日分から、2026-12-31 に数えた。
 * 信頼度の印が付いた情報だけを数えている（同じ話題が2回以上出ることもある。印のない一覧は数えていない）。
 */
export const RECORD = {
  from: "2026-11-30",
  to: "2026-12-31",
  editions: 32,
  trust: { verified: 150, multi: 66, single: 311 },
} as const;

export function trustTotal(): number {
  return RECORD.trust.verified + RECORD.trust.multi + RECORD.trust.single;
}

export function percent(part: number, total: number): number {
  return Math.round((part / total) * 100);
}

/** 期間の日数（両端を含む） */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) + 1;
}
