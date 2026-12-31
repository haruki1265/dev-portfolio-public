// 会社名で、しょくばらぼの索引を探す：GET /api/shokuba?q=メルカリ
// 索引（data/shokuba-index.json.gz）は大きいので、最初の1回だけ読み込んで、あとはメモリの中で探す。

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";
import { gunzip } from "node:zlib";
import type { NextRequest } from "next/server";
import { lookupShokuba, searchShokuba, type ShokubaIndex } from "@/lib/shokuba";

let cache: Promise<ShokubaIndex> | null = null;

function loadIndex(): Promise<ShokubaIndex> {
  cache ??= readFile(join(process.cwd(), "data", "shokuba-index.json.gz"))
    .then((b) => promisify(gunzip)(b))
    .then((b) => JSON.parse(b.toString("utf8")) as ShokubaIndex);
  // 読めなかったときは、次の呼び出しでもう一度試せるように覚えない
  cache.catch(() => (cache = null));
  return cache;
}

// GET /api/shokuba?corp=6010701027558 は、法人番号で1社だけ返す
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q") ?? "";
  const corp = request.nextUrl.searchParams.get("corp") ?? "";
  if (!/^\d{13}$/.test(corp) && (q.trim().length < 2 || q.length > 100)) return Response.json({ hits: [] });
  let index: ShokubaIndex;
  try {
    index = await loadIndex();
  } catch {
    return Response.json(
      { error: "しょくばらぼの索引がまだありません。job-tracker で npm run build:shokuba -- <CSVのパス> を実行してください。" },
      { status: 503 },
    );
  }
  if (/^\d{13}$/.test(corp)) {
    const hit = lookupShokuba(index.rows, corp);
    return Response.json({ source: index.source, hits: hit ? [hit] : [] });
  }
  return Response.json({ source: index.source, hits: searchShokuba(index.rows, q) });
}
