import { type NextRequest, NextResponse } from "next/server";

import { api } from "@/lib/api/client";

const sessionCookieName = "__Host-session";

// 로그인해야 여는 화면: 글 작성, 글 수정(/posts/<id>/edit).
const editPathPattern = /^\/posts\/[^/]+\/edit$/;

// 렌더링 전에 로그인 여부로 화면을 바꾼다. 페이지의 redirect()는 스트리밍이 시작된 뒤라 클라이언트 이동이 되고,
// 그러면 머리글(레이아웃)이 빈 채로 남는다.
export async function proxy(request: NextRequest) {
  const cookie = request.headers.get("cookie") ?? "";
  const { pathname } = request.nextUrl;

  // 방문자가 글 작성, 수정 화면을 열면 로그인 화면으로 보낸다(post-writing, post-manage plan.md 3절 "방문자 차단").
  // 수정 화면은 주소의 게시글 ID를 보지 않는다. 정수가 아닌 주소도 방문자는 로그인 화면으로 간다.
  if (pathname === "/posts/new" || editPathPattern.test(pathname)) {
    const login = new URL(`/login?next=${encodeURIComponent(pathname)}`, request.url);
    if (!request.cookies.has(sessionCookieName)) {
      return NextResponse.redirect(login);
    }
    try {
      const { response } = await api.GET("/members/me", { headers: { cookie } });
      if (response.status === 401) {
        return NextResponse.redirect(login);
      }
    } catch {
      // 연결 실패는 화면을 그린다. 저장할 때 다시 확인된다.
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
    "/posts/:postId/edit",
  ],
};
