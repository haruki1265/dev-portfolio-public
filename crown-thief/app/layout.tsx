import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans_JP, Shippori_Mincho_B1 } from "next/font/google";
import "./globals.css";

// 日本語の書体は大きいので、先読み（preload）はしない
const display = Shippori_Mincho_B1({ variable: "--font-display", weight: "800", preload: false });
const body = IBM_Plex_Sans_JP({ variable: "--font-body", weight: ["400", "700"], preload: false });

export const metadata: Metadata = {
  title: "王様と奴隷",
  description: "スマホ1台を渡し合って遊ぶ、2人用の読み合いカードゲーム（20歳以上の席向け）",
};

export const viewport: Viewport = { themeColor: "#dfe2e5" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ja" className={`${display.variable} ${body.variable}`}>
      <body>{children}</body>
    </html>
  );
}
