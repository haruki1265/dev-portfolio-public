import type { Metadata } from "next";
import { IBM_Plex_Sans_JP } from "next/font/google";
import "./globals.css";

// 日本語の書体は大きいので、先読み（preload）はしない
const plex = IBM_Plex_Sans_JP({ variable: "--font-plex", weight: ["400", "500", "700"], preload: false });

export const metadata: Metadata = {
  title: "IT用語ノート",
  description: "IT用語・情報工学を、課題と解決策のカードで復習し、自分の言葉で説明できるようにする",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ja" className={plex.variable}>
      <body>{children}</body>
    </html>
  );
}
