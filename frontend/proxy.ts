import { type NextRequest, NextResponse } from "next/server";

import { api } from "@/lib/api/client";

const sessionCookieName = "__Host-session";

// 렌더링 전에 로그인 여부로 화면을 바꾼다. 페이지의 redirect()는 스트리밍이 시작된 뒤라 클라이언트 이동이 되고,
// 그러면 머리글(레이아웃)이 빈 채로 남는다.
export async function proxy(request: NextRequest) {
  const cookie = request.headers.get("cookie") ?? "";

  // 방문자가 글 작성 화면을 열면 로그인 화면으로 보낸다(post-writing plan.md 3절 "방문자 차단").
  if (request.nextUrl.pathname === "/posts/new") {
    const login = new URL("/login?next=%2Fposts%2Fnew", request.url);
    if (!request.cookies.has(sessionCookieName)) {
      return NextResponse.redirect(login);
    }
    try {
      const { response } = await api.GET("/members/me", { headers: { cookie } });
      if (response.status === 401) {
        return NextResponse.redirect(login);
      }
    } catch {
      // 연결 실패는 화면을 그린다. 등록할 때 다시 확인된다.
    }
    return;
  }

  // 로그인한 회원이 가입, 로그인 화면을 열면 목록으로 보낸다(member-auth plan.md 3절 "로그인한 회원의 가입, 로그인").
  const { response } = await api.GET("/members/me", { headers: { cookie } });
  if (response.ok) {
    return NextResponse.redirect(new URL("/", request.url));
  }
}

// config는 빌드할 때 정적으로 읽으므로 리터럴로 쓴다.
export const config = {
  matcher: [
    { source: "/login", has: [{ type: "cookie", key: "__Host-session" }] },
    { source: "/signup", has: [{ type: "cookie", key: "__Host-session" }] },
    "/posts/new",
  ],
};
