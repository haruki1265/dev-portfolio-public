// AI（Claude Code の就活エージェント）が調べた「企業研究の追加ファイル」を、決まったフォルダから読んで返す。
// GET /api/research-patches
//
// フォルダの場所：local.config.json（.gitignore 済み）の researchPatchDir。なければ data/research-patches/。
// 画面から場所やファイル名は受け取らない（決めたフォルダの .json だけを読む）。
// フォルダは実行時に決まるので、ビルドがプロジェクト全体を取り込まないよう turbopackIgnore を付けている。

import { readdir, readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { isResearchPatch, parseResearchPatch, type ResearchPatch } from "@/lib/patch";

const MAX_FILES = 200;
const MAX_BYTES = 2_000_000;

export type PatchFile = { file: string; modifiedAt: string; patch: ResearchPatch };
export type PatchFilesResponse = { dir: string; files: PatchFile[]; skipped: string[] };

async function patchDir(): Promise<string> {
  try {
    const config = JSON.parse(await readFile(join(process.cwd(), "local.config.json"), "utf8")) as {
      researchPatchDir?: unknown;
    };
    if (typeof config.researchPatchDir === "string" && config.researchPatchDir.trim()) return config.researchPatchDir;
  } catch {
    // 設定ファイルがなければ、既定のフォルダを使う
  }
  return join(process.cwd(), "data", "research-patches");
}

export async function GET() {
  // 公開版にはファイルを置くフォルダがないので、サーバーの中は見せない
  if (process.env.VERCEL) return Response.json({ error: "公開版では使えません" }, { status: 404 });
  const dir = await patchDir();
  let names: string[];
  try {
    names = (await readdir(/*turbopackIgnore: true*/ dir)).filter((n) => n.toLowerCase().endsWith(".json")).sort();
  } catch {
    return Response.json({ dir, files: [], skipped: [] } satisfies PatchFilesResponse);
  }
  const files: PatchFile[] = [];
  const skipped: string[] = [];
  for (const file of names.slice(0, MAX_FILES)) {
    try {
      const path = join(/*turbopackIgnore: true*/ dir, file);
      const info = await stat(/*turbopackIgnore: true*/ path);
      if (!info.isFile() || info.size > MAX_BYTES) throw new Error("too big");
      const raw: unknown = JSON.parse(await readFile(/*turbopackIgnore: true*/ path, "utf8"));
      if (!isResearchPatch(raw)) throw new Error("not a patch");
      files.push({ file, modifiedAt: info.mtime.toISOString(), patch: parseResearchPatch(raw) });
    } catch {
      skipped.push(file); // 形の違うファイル・壊れたファイルは飛ばして、名前だけ知らせる
    }
  }
  return Response.json({ dir, files, skipped } satisfies PatchFilesResponse);
}
