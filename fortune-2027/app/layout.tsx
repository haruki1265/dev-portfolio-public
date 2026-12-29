import type { Metadata, Viewport } from "next";
import { Noto_Sans_JP, Zen_Maru_Gothic } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";

// 日本語の書体は大きいので、先読み（preload）はしない
const display = Zen_Maru_Gothic({ variable: "--font-display", weight: ["700", "900"], preload: false });
const body = Noto_Sans_JP({ variable: "--font-body", weight: ["400", "700"], preload: false });

export const metadata: Metadata = {
  title: "2027年の占い",
  description: "生年月日を入れるだけ。6つの占いで2027年の運勢がわかる。毎日引けるおみくじとタロットも（占いは娯楽です）",
  openGraph: {
    title: "2027年の占い",
    description: "生年月日を入れるだけ。6つの占いで2027年の運勢がわかる。毎日引けるひつじのおみくじとタロットも",
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#a99bff" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ja" className={`${display.variable} ${body.variable}`}>
      <body>
        {children}
        {/* Vercel Web Analytics：ページの閲覧数だけを数える（Cookie を使わない） */}
        <Analytics />
      </body>
    </html>
  );
}
