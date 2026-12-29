// アプリで扱うデータの形。保存の仕組み（今はブラウザ、あとでクラウド）が変わっても、この形は変えない。
import type { Research } from "./research";

export const STAGES = [
  { id: "interested", label: "気になる" },
  { id: "entry", label: "エントリー" },
  { id: "es", label: "ES・書類" },
  { id: "test", label: "テスト" },
  { id: "interview", label: "面接" },
  { id: "final", label: "最終面接" },
  { id: "offer", label: "内定" },
  { id: "closed", label: "終了" },
] as const;

export type StageId = (typeof STAGES)[number]["id"];

/** 評価の6項目。配点は就活プロフィールの100点満点の配点と同じ。 */
export const CRITERIA = [
  { id: "worklife", label: "働きやすさ", weight: 20 },
  { id: "pay", label: "給与・待遇", weight: 20 },
  { id: "tech", label: "AI・IT技術力", weight: 20 },
  { id: "product", label: "自社プロダクト・PdM", weight: 15 },
  { id: "brand", label: "知名度・ブランド", weight: 15 },
  { id: "future", label: "将来の選択肢", weight: 10 },
] as const;

export type CriterionId = (typeof CRITERIA)[number]["id"];

/** 各項目を 1〜5 で付ける。付けていない項目は入れない。 */
export type Ratings = Partial<Record<CriterionId, number>>;

/**
 * AI（就活エージェント）が付けた評価。自分の評価（1〜5）とは別に持つ。
 * 点は配点そのまま（例：働きやすさ 12/20）で持つので、元の合計点（例：83点）とずれない。
 */
export type AiScore = {
  points: Partial<Record<CriterionId, number>>; // 0〜配点
  source: string; // 例：合う企業ティア表
  asOf: string; // YYYY-MM-DD
};

export type Deadline = {
  id: string;
  title: string; // 例：ES提出、一次面接
  date: string; // YYYY-MM-DD
  done: boolean;
};

export type Company = {
  id: string;
  name: string;
  role: string; // 職種
  group: string; // 分類（例：主要研究対象）。空なら分類なし
  stage: StageId;
  memo: string;
  ratings: Ratings;
  aiScore: AiScore | null; // AI の評価。なければ null
  research: Research; // 企業研究（年収・初任給・離職率など。出典つき）
  deadlines: Deadline[];
  createdAt: string; // ISO
  updatedAt: string; // ISO
};

export type AppData = {
  version: 1;
  companies: Company[];
};
