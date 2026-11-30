import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cache Components는 쓰지 않습니다. 화면은 "use client" 컴포넌트로 만들고,
  // 데이터는 lib/db 함수와 /api 주소로만 다루는 단순한 구조를 씁니다. (CLAUDE.md 참고)
  cacheComponents: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
