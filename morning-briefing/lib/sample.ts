import type { Edition } from "./edition";

/**
 * 見本。2026-12-30 の号から項目を選び、出典を確かめ直して、短く書き直したもの。見出しも見本用。
 * 個人の情報が入る部分（今日すること・目標・地域の天気・占いなど）は入れていない。
 */
export const SAMPLE: Edition = {
  date: "2026-12-30",
  headline: "AI で工数は減った。でも、売上まで増えたと確かめた人はまだ少ない",
  lead: "大企業への調査では、売上増を確かめた人は4.9%。時間の削減と売上は、分けて見る必要がありそうです。Claude Code に新しい版は出ていません。",
  sections: [
    {
      key: "ai",
      title: "AI の新しい動き",
      items: [
        {
          title: "Claude Code の最新版は 2.1.358 のまま",
          date: "2026-12-24",
          detail: "Windows の自動モードの改善。Git Bash で消す対象がはっきり書かれていない rm を、聞いたり止めたりする代わりに、中身を調べて判断する。",
          trust: "verified",
          howToUse: "Windows で自動モードを使うなら、最新版に上げておく。",
          sources: [{ label: "Claude Code の変更履歴（GitHub）", url: "https://github.com/anthropics/claude-code/blob/main/CHANGELOG.md" }],
        },
        {
          title: "Google、Gemini のテスト環境への侵入を公表",
          date: "2026-12-29",
          detail: "12月24〜25日に、2つのモデルのコードの複製を取られた。顧客・利用者・学習用のデータへの不正なアクセスの形跡はないと説明している。",
          trust: "verified",
          sources: [{ label: "Google 公式ブログ", url: "https://blog.google/innovation-and-ai/technology/safety-security/unauthorized-exfiltration-testing-environment/" }],
        },
        {
          title: "Codex のクラウドで、Mac なしに iPhone アプリを試作できるように",
          date: "2026-12-29",
          detail: "文章で頼んで作ったアプリを、その場でプレビューしながら直せる。iPhone に入れたり配信したりするには、今までどおり Mac が必要。",
          trust: "multi",
          howToUse: "個人開発の試作で、ほかの道具と作り方を比べる題材にする。",
          sources: [
            { label: "テクノエッジ", url: "https://www.techno-edge.net/article/2026/12/29/6196.html" },
            { label: "GIGAZINE", url: "https://gigazine.net/news/20261229-codex-iphone-app/" },
          ],
        },
      ],
    },
    {
      key: "cases",
      title: "AI を使って効果が出ている事例",
      items: [
        {
          title: "鴻池運輸：2か月目は作業が36%増え、4か月で21%減に",
          date: "2026-12-23",
          detail: "社内システムの開発に AI を導入。不慣れなうちは作業時間が増え、3か月目から効果が見え始めた。",
          trust: "single",
          howToUse: "導入の効果は、最初の1〜2か月だけで決めない。",
          sources: [{ label: "ITmedia ビジネスオンライン", url: "https://www.itmedia.co.jp/business/articles/2612/23/news007.html" }],
        },
        {
          title: "大企業の調査：工数削減の実感は76.2%、売上増の確認は4.9%",
          date: "2026-12-04",
          detail: "従業員500人以上の企業で AI に関わる1003人が対象。企業全体の割合ではない。",
          trust: "single",
          sources: [{ label: "DXマガジン", url: "https://dxmagazine.jp/news/2666ko7935/" }],
        },
      ],
    },
    {
      key: "articles",
      title: "エンジニアに読まれている記事",
      items: [
        {
          title: "mise がすごい進化していた",
          date: "2026-12-28",
          detail: "開発の道具をそろえるツールの話。はてなブックマーク115（当日の朝）。この日は本文を読まず、題名しか確かめていない。",
          trust: "single",
          sources: [{ label: "tellme.tokyo", url: "https://tellme.tokyo/post/2026/12/28/mise-evolution/" }],
        },
        {
          title: "pstack を導入すると Claude Code のワークフローはどう変わるのか",
          date: "2026-12-26",
          detail: "はてなブックマーク78（当日の朝）。この日は本文を読めず、題名しか確かめていない。",
          trust: "single",
          sources: [{ label: "blog.lai.so", url: "https://blog.lai.so/pstack/" }],
        },
      ],
    },
  ],
  unverified: ["mise と pstack の記事の中身（題名しか確かめていない）"],
  gaps: ["note・dev.to・Speaker Deck・blog.lai.so に接続できなかった"],
};
