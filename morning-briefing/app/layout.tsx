import type { Metadata } from "next";
import { M_PLUS_2, Noto_Sans_JP } from "next/font/google";
import "./globals.css";

// 日本語の書体は大きいので、先読み（preload）はしない
const display = M_PLUS_2({ variable: "--font-display", weight: ["800"], preload: false });
const body = Noto_Sans_JP({ variable: "--font-body", weight: ["400", "700"], preload: false });

export const metadata: Metadata = {
  title: "朝のブリーフィング",
  description: "毎朝 AI が情報を集め、どこまで確かめたかの印をつけて届ける仕組みの紹介",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ja" className={`${display.variable} ${body.variable}`}>
      <body>{children}</body>
    </html>
  );
}
