import { type NextRequest, NextResponse } from "next/server";

import { api } from "@/lib/api/client";

// 로그인한 회원이 가입, 로그인 화면을 열면 렌더링 전에 목록으로 보낸다(plan.md 3절 "로그인한 회원의 가입, 로그인").
// 페이지의 redirect()는 스트리밍이 시작된 뒤라 클라이언트 이동이 되고, 그러면 머리글(레이아웃)이 빈 채로 남는다.
export async function proxy(request: NextRequest) {
  const { response } = await api.GET("/members/me", { headers: { cookie: request.headers.get("cookie") ?? "" } });
  if (response.ok) {
    return NextResponse.redirect(new URL("/", request.url));
  }
}

// config는 빌드할 때 정적으로 읽으므로 리터럴로 쓴다.
export const config = {
  matcher: [
    { source: "/login", has: [{ type: "cookie", key: "__Host-session" }] },
    { source: "/signup", has: [{ type: "cookie", key: "__Host-session" }] },
  ],
};
