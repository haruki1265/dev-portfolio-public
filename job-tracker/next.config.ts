import type { NextConfig } from "next";

// 会社名でしょくばらぼを探す API（app/api/shokuba）を持つので、静的な書き出しではなく、サーバーとして動かす。
const nextConfig: NextConfig = {
  // 公開版（Vercel）では、手元の PC でしか使えない機能を画面に出さない
  env: { NEXT_PUBLIC_HOSTED: process.env.VERCEL ? "1" : "" },
  // 会社を探す索引を、公開版のサーバーにも必ず入れる
  outputFileTracingIncludes: { "/api/shokuba": ["./data/shokuba-index.json.gz"] },
};

export default nextConfig;
