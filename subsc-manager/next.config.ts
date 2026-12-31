import type { NextConfig } from "next";
import { readPhone } from "./lib/access";
import { dataDir } from "./lib/fileData";

const phone = readPhone(dataDir());

const nextConfig: NextConfig = {
  // 公開版（Vercel）では、データをサーバーに置かず、使う人のブラウザの中だけに保存する
  env: { NEXT_PUBLIC_STORAGE: process.env.NEXT_PUBLIC_STORAGE || (process.env.VERCEL ? "browser" : "") },
  // 普段から npm run dev で使うので、開発用の印が画面の文字に重ならないようにする
  devIndicators: false,
  // スマホから開くときの名前。設定していなければ、この PC からしか開けない
  allowedDevOrigins: phone ? [phone.host] : [],
};

export default nextConfig;
