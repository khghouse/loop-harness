import { defineConfig, devices } from "@playwright/test";

// E2E 테스트 (docs ADR-0005). 개발 서버(3000, 8080)와 겹치지 않게 전용 포트와 전용 DB(community_board_e2e)를 쓴다.
const webPort = 13000;
const apiPort = 18080;
const databaseURL =
  process.env.E2E_DATABASE_URL ??
  "postgres://community_board:community_board@localhost:5432/community_board_e2e";

export default defineConfig({
  testDir: "e2e",
  forbidOnly: !!process.env.CI,
  // 기능 E2E가 같은 E2E DB를 비우고 채우므로 직렬로 실행한다.
  workers: 1,
  // CI는 실패하면 playwright-report를 artifact로 올린다 (harness ADR-0019).
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { baseURL: `http://localhost:${webPort}` },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      command: "go run ./cmd/server",
      cwd: "../backend",
      // 라우트가 없으면 모든 경로가 404라 url 대신 포트로 기동을 확인한다.
      port: apiPort,
      env: { DATABASE_URL: databaseURL, PORT: String(apiPort), APP_ORIGIN: `http://localhost:${webPort}` },
    },
    {
      command: `npm run dev -- --port ${webPort}`,
      url: `http://localhost:${webPort}`,
      env: { API_ORIGIN: `http://localhost:${apiPort}` },
    },
  ],
});
