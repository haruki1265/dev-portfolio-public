"use client";

import Link from "next/link";
import { useEffect } from "react";
import { track } from "@/lib/track";

const PAGES = [["/", "2027年の運勢"], ["/omikuji", "おみくじ"], ["/tarot", "タロット"]] as const;

export function Nav({ here }: { here: (typeof PAGES)[number][0] }) {
  // 開かれた回数（どのページから来ても、同じタブでは1回だけ数える）
  useEffect(() => {
    try {
      if (sessionStorage.getItem("viewed")) return;
      sessionStorage.setItem("viewed", "1");
    } catch {}
    track({ event: "view" });
  }, []);
  return (
    <nav className="nav" aria-label="占いの種類">
      {PAGES.map(([href, name]) => <Link key={href} href={href} aria-current={here === href ? "page" : undefined}>{name}</Link>)}
    </nav>
  );
}
