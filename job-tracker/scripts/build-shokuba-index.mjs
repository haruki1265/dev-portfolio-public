// しょくばらぼ（厚労省・職場情報総合サイト）の CSV 一括ダウンロードから、アプリの検索用の索引を作る。
//
// 使い方（job-tracker フォルダで）:
//   1. https://shokuba.mhlw.go.jp/shokuba/utilize/utilize010.do から ZIP を落として、中の CSV を取り出す
//   2. npm run build:shokuba -- <CSVのパス>
// 出力: data/shokuba-index.json.gz（圧縮して約5MB。公開版でも使うのでリポジトリに入れる）
//
// CSV は Shift_JIS（Windows-31J）で、約16万社・634列・400MB 超。全部を読み込まず、少しずつ読んで必要な列だけ残す。

import { createReadStream, mkdirSync, writeFileSync, statSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

// 列の見出し（完全一致）。lib/shokuba.ts の SHOKUBA_COLUMNS と同じ順にする。
const HEADERS = [
  "法人番号",
  "企業名",
  "企業規模",
  "企業ホームページ",
  "新卒者の採用・定着状況(前年度/2年度前/3年度前)-男女計",
  "新卒者の採用・定着状況(前年度/2年度前/3年度前)-離職者数",
  "正社員の平均継続勤務年数",
  "男女の平均継続勤務年数の差異-男性（一覧）",
  "男女の平均継続勤務年数の差異-女性（一覧）",
  "従業員の平均年齢",
  "月平均所定外労働時間",
  "対象労働者全体の月平均の法定時間外労働時間と法定休日労働時間の合計-平均残業時間（詳細）",
  "正社員の有給休暇取得日数",
  "年次有給休暇取得率（全体）-取得率",
  "年次有給休暇取得率（雇用管理区分）-取得率（一覧）",
  "男女別採用10年前後の継続雇用割合-男性（一覧）",
  "男女別採用10年前後の継続雇用割合-女性（一覧）",
  "育児休業取得率（男性）-男性取得率（一覧）",
  "育児休業取得率（女性）-女性取得率（一覧）",
  "管理職に占める女性の割合",
  "更新日時",
];

const csvPath = process.argv[2];
if (!csvPath) {
  console.error("CSV のパスを指定してください: npm run build:shokuba -- <CSVのパス>");
  process.exit(1);
}
const here = dirname(fileURLToPath(import.meta.url));
const outPath = join(here, "..", "data", "shokuba-index.json.gz");

/** 引用符つき CSV を、文字の流れから1行ずつ取り出す（セルの中の改行・カンマ・"" に対応） */
function* csvRows(state, text, final) {
  const { buf } = state;
  let i = 0;
  for (; i < text.length; i++) {
    const ch = text[i];
    if (state.quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          state.cell += '"';
          i++;
        } else if (i + 1 >= text.length && !final) {
          // 次の塊の最初の文字を見ないと "" か閉じ引用符か分からない
          state.pendingQuote = true;
        } else {
          state.quoted = false;
        }
      } else {
        state.cell += ch;
      }
      continue;
    }
    if (ch === '"') state.quoted = true;
    else if (ch === ",") {
      buf.push(state.cell);
      state.cell = "";
    } else if (ch === "\n") {
      buf.push(state.cell.replace(/\r$/, ""));
      state.cell = "";
      yield buf.splice(0);
    } else state.cell += ch;
  }
  if (final && (state.cell || buf.length)) {
    buf.push(state.cell);
    state.cell = "";
    yield buf.splice(0);
  }
}

const decoder = new TextDecoder("shift_jis");
const state = { buf: [], cell: "", quoted: false, pendingQuote: false };
let indexes = null;
const rows = [];
let total = 0;

function handle(cells) {
  if (!indexes) {
    indexes = HEADERS.map((h) => {
      const at = cells.indexOf(h);
      if (at < 0) throw new Error(`CSV に「${h}」の列が見つかりません。CSV の形が変わった可能性があります。`);
      return at;
    });
    return;
  }
  total++;
  const picked = indexes.map((at) => (cells[at] ?? "").trim());
  if (!picked[1]) return; // 企業名のない行は使わない
  rows.push(picked);
}

const stream = createReadStream(csvPath, { highWaterMark: 1 << 20 });
for await (const chunk of stream) {
  let text = decoder.decode(chunk, { stream: true });
  if (state.pendingQuote) {
    state.pendingQuote = false;
    if (text[0] === '"') {
      state.cell += '"';
      text = text.slice(1);
    } else state.quoted = false;
  }
  for (const r of csvRows(state, text, false)) handle(r);
}
for (const r of csvRows(state, decoder.decode(), true)) handle(r);

mkdirSync(dirname(outPath), { recursive: true });
const index = { source: basename(csvPath), builtAt: new Date().toISOString(), rows };
writeFileSync(outPath, gzipSync(JSON.stringify(index), { level: 9 }));
console.log(`${total}社を読み、${rows.length}社を索引にしました → ${outPath}（${(statSync(outPath).size / 1e6).toFixed(1)}MB）`);
