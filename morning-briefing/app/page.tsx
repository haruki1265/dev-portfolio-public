import { SampleEdition } from "@/components/SampleEdition";
import { TRUST, type Trust } from "@/lib/edition";
import { toMarkdown } from "@/lib/markdown";
import { percent, RECORD, trustTotal } from "@/lib/record";
import { SAMPLE } from "@/lib/sample";

const FLOW = [
  { title: "調べる", text: "毎朝6時、クラウドの AI が公式の発表・RSS・API・Web 検索から集める" },
  { title: "印をつける", text: "一次情報を開いて確かめたかどうかで、3つに分ける" },
  { title: "ためる", text: "決めた形の JSON でデータベースに保存する" },
  { title: "読む", text: "アプリで読む。前の日からの変化も出る" },
  { title: "残す", text: "Markdown に変えてノートへ。手で書いたノートは上書きしない" },
];

const CHANGES = [
  { date: "11月22日", title: "朝刊と夕刊で始めた", text: "1日2回、AI の話題を中心に集めた。" },
  { date: "11月24日", title: "夕刊をやめた", text: "ほとんど見ていなかったため。朝だけにした。" },
  { date: "11月29日", title: "朝刊をブリーフィングに変えた", text: "ニュースの一覧から、自分が使える情報と事例を中心にした形へ。" },
  { date: "12月6日", title: "エンジニアの記事を足した", text: "技術記事のサイトから、読まれているものを毎朝8〜12件。" },
];

const TRUST_ORDER: Trust[] = ["verified", "multi", "single"];

export default function Page() {
  const total = trustTotal();
  return (
    <main className="page">
      <header className="bento hero">
        <div className="box key hero-main">
          <p className="eyebrow">朝のブリーフィング</p>
          <h1>毎朝 AI が調べて、どこまで確かめたかの印をつけて届ける</h1>
          <p>自分のために作って、毎朝動いている仕組みです。このページは、個人の情報を抜いた見本です。</p>
        </div>
        <div className="box">
          <p className="number">{RECORD.editions}<span>日</span></p>
          <p>続けて作れた日数。11月30日から12月31日まで、抜けた日はない。</p>
        </div>
        <div className="box">
          <p className="number">{total}<span>件</span></p>
          <p>この間に信頼度の印をつけた情報の数。</p>
        </div>
      </header>

      <section aria-labelledby="trust">
        <h2 id="trust">印をつけた情報のうち、一次情報で確かめられたのは{percent(RECORD.trust.verified, total)}%</h2>
        <p className="lead">半分以上は、1つの情報源でしか見ていないか、詳しいことが分からないものです。だから、確かめた度合いを隠さずに出しています。印は AI がつけたもので、全部を人が確かめ直したわけではありません。</p>
        <ul className="trust">
          {TRUST_ORDER.map((key) => {
            const share = percent(RECORD.trust[key], total);
            return (
              <li className="box" key={key}>
                <p className="trust-name">{TRUST[key].mark} {TRUST[key].label}</p>
                <p className="number small">{share}<span>%（{RECORD.trust[key]}件）</span></p>
                <div className="bar" aria-hidden="true"><div className={key} style={{ width: `${share}%` }} /></div>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="sample">
        <h2 id="sample">見本：12月30日の号</h2>
        <p className="lead">この日の号から7件を選び、出典を確かめ直して、見出しも含めて短く書き直しました。印でしぼり込めます。</p>
        <SampleEdition edition={SAMPLE} markdown={toMarkdown(SAMPLE)} />
      </section>

      <section aria-labelledby="flow">
        <h2 id="flow">仕組み</h2>
        <ol className="flow">
          {FLOW.map((step, index) => (
            <li className="box" key={step.title}>
              <span className="step">{index + 1}</span>
              <h3>{step.title}</h3>
              <p>{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="changes">
        <h2 id="changes">使いながら変えてきたこと</h2>
        <ol className="changes">
          {CHANGES.map((change) => (
            <li className="box" key={change.title}>
              <p className="date">{change.date}</p>
              <h3>{change.title}</h3>
              <p>{change.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <footer>
        数字は、保管している32日分のファイルから2026年12月31日に数えたものです。同じ日の中や、日をまたいで同じ話題が出ることもあります。話題のニュースと技術記事の一覧には印をつけていないので、この数に入れていません。
      </footer>
    </main>
  );
}
