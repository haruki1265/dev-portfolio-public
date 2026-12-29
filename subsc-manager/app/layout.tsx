import type { Metadata } from "next";
import { Barlow_Condensed, IBM_Plex_Sans_JP } from "next/font/google";
import "./globals.css";

// 日本語の書体は大きいので、先読み（preload）はしない
const body = IBM_Plex_Sans_JP({ variable: "--font-body", weight: ["400", "600"], preload: false });
const num = Barlow_Condensed({ variable: "--font-num", weight: "500", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "サブスク管理",
  // desktop/start.mjs が、3103番で動いているのがこのアプリかを見分けるのに使う
  applicationName: "subsc-manager",
  description: "無料期間の解約忘れを防ぎ、サブスクの更新日と合計を1か所で見る",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ja" className={`${body.variable} ${num.variable}`}>
      <body>{children}</body>
    </html>
  );
}
