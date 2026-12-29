import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 普段から npm run dev で使うので、開発用の印が画面の文字に重ならないようにする
  devIndicators: false,
};

export default nextConfig;
