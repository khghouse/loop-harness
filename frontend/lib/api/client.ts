import createClient from "openapi-fetch";

import type { paths } from "./schema.gen";

// 서버(Server Component)에서 Go API를 직접 부르는 클라이언트. 브라우저에서는 쓰지 않는다.
// 로그인 여부가 필요한 호출은 요청의 Cookie 헤더를 실어 보낸다: api.GET(path, { headers: { cookie } }).
export const api = createClient<paths>({
  baseUrl: process.env.API_ORIGIN ?? "http://localhost:8080",
});

// 브라우저(Client Component)에서 같은 출처의 /api를 부르는 클라이언트. Next.js가 Go 서버로 넘긴다(docs ADR-0003).
// 세션 쿠키는 브라우저가 싣고 받는다. 화면 코드는 쿠키를 다루지 않는다.
export const browserApi = createClient<paths>({ baseUrl: "/api" });
