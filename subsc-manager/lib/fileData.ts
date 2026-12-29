import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { localToday } from "./dates";
import { emptyData, parseData } from "./storage";
import type { AppData } from "./types";

/** データの置き場所。リポジトリに混ざらないよう、ホームフォルダに置く */
export const dataDir = () => process.env.SUBSC_DATA_DIR || join(homedir(), ".subsc-manager");

export type Loaded = {
  data: AppData;
  /** ファイルの中身から作る印。保存のとき、読んだあとに別の窓で変わっていないかを確かめる */
  rev: string;
  exists: boolean;
};

const fileIn = (dir: string) => join(dir, "data.json");
const revOf = (text: string) => createHash("sha256").update(text).digest("hex").slice(0, 16);

// 読む・比べる・書くの間にほかの保存が割り込まないよう、同期の関数だけを使う

export function readData(dir: string): Loaded {
  const file = fileIn(dir);
  if (!existsSync(file)) return { data: emptyData(), rev: "", exists: false };
  const text = readFileSync(file, "utf8");
  const rev = revOf(text);
  let result = { data: emptyData(), dropped: 1 };
  try {
    result = parseData(text);
  } catch {
    // 下で控えを残して、空の状態で始める
  }
  // 次の保存で消えないよう、読めなかった元のファイルを別の名前で残す
  if (result.dropped > 0) copyFileSync(file, join(dir, `unreadable-${rev}.json`));
  return { data: result.data, rev, exists: true };
}

/** 読んだときから変わっていれば書かずに、いまの内容を返す */
export function writeData(dir: string, data: AppData, baseRev: string): { ok: true; rev: string } | { ok: false; current: Loaded } {
  const current = readData(dir);
  if (current.rev !== baseRev) return { ok: false, current };
  mkdirSync(dir, { recursive: true });
  const file = fileIn(dir);
  // その日の最初の保存の前に、前の日までの内容を控える
  const backup = join(dir, `backup-${localToday()}.json`);
  if (current.exists && !existsSync(backup)) copyFileSync(file, backup);
  const text = JSON.stringify(data, null, 2);
  // 途中で止まっても元のファイルが壊れないよう、書き終えてから入れ替える
  writeFileSync(`${file}.tmp`, text, "utf8");
  renameSync(`${file}.tmp`, file);
  return { ok: true, rev: revOf(text) };
}
