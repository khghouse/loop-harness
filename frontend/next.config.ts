import type { NextConfig } from "next";

// 브라우저는 같은 출처의 /api를 호출하고, Next.js가 Go 서버로 넘긴다 (docs ADR-0003).
const apiOrigin = process.env.API_ORIGIN ?? "http://localhost:8080";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        // next/font가 만드는 CSS(Next.js 내부)는 Tailwind 로더를 거치면 글꼴 url이 깨진다.
        condition: { not: "foreign" },
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${apiOrigin}/:path*` }];
  },
};

export default nextConfig;
