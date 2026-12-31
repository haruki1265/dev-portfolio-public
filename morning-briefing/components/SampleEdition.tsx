"use client";

import { useState } from "react";
import { countByTrust, filterByTrust, TRUST, type Edition, type Trust } from "@/lib/edition";

const FILTERS: (Trust | "all")[] = ["all", "verified", "multi", "single"];

export function SampleEdition({ edition, markdown }: { edition: Edition; markdown: string }) {
  const [trust, setTrust] = useState<Trust | "all">("all");
  const [asMarkdown, setAsMarkdown] = useState(false);
  const counts = countByTrust(edition);
  const all = counts.verified + counts.multi + counts.single;

  return (
    <div className="edition">
      <div className="controls">
        <div role="group" aria-label="見え方">
          <button type="button" aria-pressed={!asMarkdown} onClick={() => setAsMarkdown(false)}>アプリの形</button>
          <button type="button" aria-pressed={asMarkdown} onClick={() => setAsMarkdown(true)}>ノートの形（Markdown）</button>
        </div>
        {!asMarkdown && (
          <div role="group" aria-label="信頼度でしぼり込む">
            {FILTERS.map((key) => (
              <button type="button" key={key} aria-pressed={trust === key} onClick={() => setTrust(key)}>
                {key === "all" ? `全部 ${all}` : `${TRUST[key].mark} ${TRUST[key].label} ${counts[key]}`}
              </button>
            ))}
          </div>
        )}
      </div>

      {asMarkdown ? (
        <pre className="markdown" tabIndex={0} aria-label="Markdown に変えたもの">{markdown}</pre>
      ) : (
        <>
          <div className="box key">
            <h3 className="headline">{edition.headline}</h3>
            <p>{edition.lead}</p>
          </div>
          {filterByTrust(edition, trust).map((section) => (
            <div key={section.key}>
              <h3 className="section-title">{section.title}</h3>
              <ul className="items">
                {section.items.map((item) => (
                  <li className="box" key={item.title}>
                    <p className="chip">{TRUST[item.trust].mark} {TRUST[item.trust].label}</p>
                    {item.date && <p className="published">元の記事・発表：{Number(item.date.slice(5, 7))}月{Number(item.date.slice(8))}日</p>}
                    <h4>{item.title}</h4>
                    <p>{item.detail}</p>
                    {item.howToUse && <p className="use"><b>AI の提案：</b>{item.howToUse}</p>}
                    <p className="sources">
                      出典：
                      {item.sources.map((source) => (
                        <a href={source.url} key={source.url} target="_blank" rel="noreferrer">{source.label}</a>
                      ))}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <div className="notes">
            <div className="box">
              <h4>事実として扱っていない情報</h4>
              <ul>{edition.unverified.map((text) => <li key={text}>{text}</li>)}</ul>
            </div>
            <div className="box">
              <h4>取れなかったもの</h4>
              <ul>{edition.gaps.map((text) => <li key={text}>{text}</li>)}</ul>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
