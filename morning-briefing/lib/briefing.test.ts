import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { checkEdition, countByTrust, filterByTrust, type Edition } from "./edition";
import { contentHash, decideSave, SOURCE_MARK, toMarkdown } from "./markdown";
import { daysBetween, percent, RECORD, trustTotal } from "./record";
import { SAMPLE } from "./sample";

const edit = (change: (edition: Edition) => void): Edition => {
  const copy = structuredClone(SAMPLE);
  change(copy);
  return copy;
};

describe("保存する前の点検", () => {
  it("見本は合格する", () => {
    expect(checkEdition(SAMPLE)).toEqual([]);
  });
  it("出典の URL がない項目を見つける", () => {
    const bad = edit((e) => (e.sections[0].items[0].sources[0].url = ""));
    expect(checkEdition(bad)).toHaveLength(1);
    expect(checkEdition(bad)[0]).toContain("出典の URL がない");
  });
  it("同じ出典が2回出ていたら知らせる", () => {
    const bad = edit((e) => (e.sections[1].items[0].sources = e.sections[0].items[0].sources));
    expect(checkEdition(bad)[0]).toContain("重なっている");
  });
  it("複数で確認とあるのに出典が1つなら知らせる", () => {
    const bad = edit((e) => (e.sections[0].items[0].trust = "multi"));
    expect(checkEdition(bad)[0]).toContain("出典が1つしかない");
  });
  it("号より後の日付を見つける", () => {
    const bad = edit((e) => (e.sections[0].items[0].date = "2027-01-01"));
    expect(checkEdition(bad)[0]).toContain("号より後");
  });
  it("空の見出しと、日付の形のまちがいを見つける", () => {
    const bad = edit((e) => {
      e.date = "12/30";
      e.sections[0].items = [];
    });
    expect(checkEdition(bad)).toHaveLength(2);
  });
});

describe("信頼度の印", () => {
  it("数えた合計が項目の数と合う", () => {
    const counts = countByTrust(SAMPLE);
    const items = SAMPLE.sections.flatMap((section) => section.items).length;
    expect(counts.verified + counts.multi + counts.single).toBe(items);
  });
  it("しぼり込むと、その印だけが残り、空の見出しは消える", () => {
    const sections = filterByTrust(SAMPLE, "verified");
    expect(sections.map((section) => section.key)).toEqual(["ai"]);
    expect(sections[0].items.every((item) => item.trust === "verified")).toBe(true);
    expect(SAMPLE.sections[0].items).toHaveLength(3);
  });
});

describe("Markdown への変換", () => {
  const markdown = toMarkdown(SAMPLE);
  it("全部の項目に、印と出典のリンクが付く", () => {
    for (const item of SAMPLE.sections.flatMap((section) => section.items)) {
      expect(markdown).toContain(`### ${item.title}`);
      for (const source of item.sources) expect(markdown).toContain(`](${source.url})`);
    }
    expect(markdown.match(/^- 信頼度：/gm)).toHaveLength(7);
  });
  it("確かめられなかったことも書く", () => {
    expect(markdown).toContain("## 事実として扱っていない情報");
    expect(markdown).toContain("## 取れなかったもの");
  });
  it("同じ中身なら同じ印、変われば違う印になる", () => {
    expect(contentHash("あ")).toBe(contentHash("あ"));
    expect(contentHash("あ")).not.toBe(contentHash("い"));
  });
});

describe("保存のしかた", () => {
  const next = toMarkdown(SAMPLE);
  it("ファイルがなければ作る", () => {
    expect(decideSave(null, next)).toBe("create");
  });
  it("手で書いたノートは上書きしない", () => {
    expect(decideSave("# 自分のメモ\n", next)).toBe("keep-handmade");
    // 本文にたまたま同じ文字があっても、先頭の欄になければ手書きとみなす
    expect(decideSave(`# メモ\n\n${SOURCE_MARK}\n`, next)).toBe("keep-handmade");
  });
  it("自動で作ったものは、変わったときだけ書き直す", () => {
    const before = toMarkdown(edit((e) => (e.headline = "前の見出し")));
    expect(decideSave(before, next)).toBe("update");
    expect(decideSave(next, next)).toBe("skip-same");
    expect(decideSave(next.replaceAll("\n", "\r\n"), next)).toBe("skip-same");
  });
});

describe("運用の記録", () => {
  it("期間の日数と号の数が同じ（抜けた日がない）", () => {
    expect(daysBetween(RECORD.from, RECORD.to)).toBe(RECORD.editions);
  });
  it("割合の合計が100%になる", () => {
    const total = trustTotal();
    expect(total).toBe(527);
    expect(Object.values(RECORD.trust).reduce((sum, n) => sum + percent(n, total), 0)).toBe(100);
  });
});

describe("個人の情報が入っていない", () => {
  it("公開する文章に、連絡先や PC の中の場所が書かれていない", () => {
    const root = join(__dirname, "..");
    const files = ["README.md", ...["lib", "app", "components", "prompt"].flatMap((dir) =>
      readdirSync(join(root, dir)).filter((name) => /\.(tsx?|md)$/.test(name) && !name.includes(".test.")).map((name) => join(dir, name)),
    )];
    // メールアドレス・PC の中のパス・非公開のアプリの URL
    const ng = /[\w.+-]+@[\w-]+\.[a-z]{2,}|C:\\Users|\/c\/Users|claude\.ai\/artifact/i;
    for (const file of files) expect(readFileSync(join(root, file), "utf8"), file).not.toMatch(ng);
  });
});
