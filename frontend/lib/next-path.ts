// 상대 경로를 해석할 기준 출처. 앱 밖으로 나가는지만 보므로 실제 출처가 아니어도 결과가 같다.
const base = new URL("http://app.invalid");

// safeNextPath는 로그인 뒤 돌아갈 경로다. 앱 안의 경로가 아니거나 로그인, 가입 화면이면 목록(/)이다(plan.md 3절 "로그인 뒤 돌아가기").
export function safeNextPath(next: string | undefined): string {
  // URL 해석은 탭과 줄바꿈을 지워 "/<탭>/evil.com"이 "//evil.com"이 되므로 해석 전에 거절한다.
  // "//"로 시작하면 다른 사이트이거나, 사이트 이름이 비어 있어 new URL이 예외를 낸다.
  if (!next || !next.startsWith("/") || next.startsWith("//") || /[\u0000-\u001f\u007f\\]/.test(next)) {
    return "/";
  }
  const url = new URL(next, base);
  if (url.origin !== base.origin || url.pathname === "/login" || url.pathname === "/signup") {
    return "/";
  }
  return next;
}
