import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// 단위 테스트 (docs ADR-0005). async Server Component와 사용자 흐름은 Playwright(e2e/)로 검증한다.
export default defineConfig({
  plugins: [react()],
  resolve: { tsconfigPaths: true },
  test: {
    environment: "jsdom",
    include: ["**/*.test.{ts,tsx}"],
    exclude: ["node_modules/**", "e2e/**", ".next/**"],
  },
});
