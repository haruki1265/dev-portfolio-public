import { TRUST, type Edition } from "./edition";

/** この印がある Markdown だけを「自動で作ったもの」とみなす */
export const SOURCE_MARK = "source: morning-briefing";

/** 中身が変わったかを見分けるための短い印（FNV-1a。暗号の用途には使わない） */
export function contentHash(text: string): string {
  let hash = 0x811c9dc5;
  for (const char of text) {
    hash ^= char.codePointAt(0)!;
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

export function toMarkdown(edition: Edition): string {
  const body = [
    `# ブリーフィング ${edition.date}`,
    "",
    `> **${edition.headline}**`,
    "",
    edition.lead,
  ];
  for (const section of edition.sections) {
    body.push("", `## ${section.title}`);
    for (const item of section.items) {
      const trust = TRUST[item.trust];
      const date = item.date ? ` ／ ${item.date}` : "";
      body.push("", `### ${item.title}`, "", `- 信頼度：${trust.mark} ${trust.label}${date}`, `- ${item.detail}`);
      if (item.howToUse) body.push(`- どう使えるか（AI の提案）：${item.howToUse}`);
      body.push(`- 出典：${item.sources.map((source) => `[${source.label}](${source.url})`).join(" ／ ")}`);
    }
  }
  if (edition.unverified.length > 0) {
    body.push("", "## 事実として扱っていない情報", "", ...edition.unverified.map((text) => `- ${text}`));
  }
  if (edition.gaps.length > 0) {
    body.push("", "## 取れなかったもの", "", ...edition.gaps.map((text) => `- ${text}`));
  }
  const text = body.join("\n") + "\n";
  const front = ["---", `date: ${edition.date}`, SOURCE_MARK, `content_hash: ${contentHash(text)}`, "---", ""];
  return front.join("\n") + "\n" + text;
}

export type SaveAction = "create" | "update" | "skip-same" | "keep-handmade";

function frontmatter(markdown: string): string[] {
  const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(markdown);
  return match ? match[1].split(/\r?\n/) : [];
}

/**
 * 保存先に同じ名前のファイルがあるとき、どうするかを決める。
 * 手で書いたノートは絶対に上書きしない。自動で作ったものは、中身が変わったときだけ書き直す。
 */
export function decideSave(existing: string | null, next: string): SaveAction {
  if (existing === null) return "create";
  const lines = frontmatter(existing);
  if (!lines.includes(SOURCE_MARK)) return "keep-handmade";
  const hashOf = (list: string[]) => list.find((line) => line.startsWith("content_hash:"));
  return hashOf(lines) === hashOf(frontmatter(next)) ? "skip-same" : "update";
}
