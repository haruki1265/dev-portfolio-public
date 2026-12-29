import type { Metadata } from "next";
import Link from "next/link";
import { METHODS, ORIGINAL } from "@/lib/sources";

export const metadata: Metadata = { title: "占いの根拠 | 2027年の占い" };

export default function About() {
  return (
    <main className="app">
      <header className="hero small">
        <h1>占いの根拠</h1>
        <p>6つの占いとタロット、おみくじを読み比べ、共通していた意味をもとに文章を書き直しました。</p>
      </header>
      <section className="box">
        <p>計算は、昔からある占いの決まりどおり。文章は、下のサイトや動画の内容を写さず、このアプリのために書いたものです。どの占いも、当たることが科学的に確かめられたものではありません。</p>
      </section>
      {METHODS.map((m) => (
        <section className="box" key={m.name}>
          <h2 className="h">{m.name}</h2>
          <p><b>使った所</b>：{m.use}</p>
          <p>{m.note}</p>
          <ul className="list">
            {m.sources.map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noopener noreferrer">{s.title}</a></li>)}
          </ul>
        </section>
      ))}
      <section className="box">
        <h2 className="h">このアプリの創作</h2>
        <ul className="list">{ORIGINAL.map((o) => <li key={o}>{o}</li>)}</ul>
      </section>
      <p className="disclaimer">読み比べた日：2026年12月24日<br /><Link href="/">占いにもどる</Link></p>
    </main>
  );
}
