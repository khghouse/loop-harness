import createClient from "openapi-fetch";

import type { paths } from "./schema.gen";

// 서버(Server Component)에서 Go API를 직접 부르는 클라이언트. 브라우저에서는 쓰지 않는다.
export const api = createClient<paths>({
  baseUrl: process.env.API_ORIGIN ?? "http://localhost:8080",
});
