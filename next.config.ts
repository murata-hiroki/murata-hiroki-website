import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 2026-12 に閉じた選挙期の申込ページ。古いリンクはトップへ送る（申込データは書き出して別に保管）
  async redirects() {
    return [
      { source: '/kessei', destination: '/', permanent: false },
      { source: '/volunteer', destination: '/', permanent: false },
    ];
  },
};

export default nextConfig;
