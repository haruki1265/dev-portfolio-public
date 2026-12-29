import type { NextConfig } from "next";
import { readPhone } from "./lib/access";
import { dataDir } from "./lib/fileData";

const phone = readPhone(dataDir());

const nextConfig: NextConfig = {
  // 普段から npm run dev で使うので、開発用の印が画面の文字に重ならないようにする
  devIndicators: false,
  // スマホから開くときの名前。設定していなければ、この PC からしか開けない
  allowedDevOrigins: phone ? [phone.host] : [],
};

export default nextConfig;
