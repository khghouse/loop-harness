---
status: accepted
date: 2026-11-27
decision-makers: 프로젝트 오너
consulted: Claude (레퍼런스 조사, 제안)
confidence: medium
---

# 서버 세션과 쿠키로 인증합니다

## 맥락과 문제

회원만 글과 댓글을 쓸 수 있고(CB-FR), 로그인에 5회 연속 실패한 계정은 10분 동안 잠급니다. 관리자는 남의 콘텐츠를 삭제할 수 있습니다. 브라우저에서만 쓰는 서비스이고, 프론트엔드와 백엔드를 같은 출처(same-origin)로 제공할 수 있습니다. 로그인 상태를 어떻게 유지할지 정해야 합니다.

## 결정 동인

- 세션을 서버에서 즉시 무효화할 수 있을 것
- 브라우저의 스크립트가 인증 정보를 읽지 못할 것 (XSS 대비)
- OWASP 권장 사항을 따를 것

## 검토한 선택지

- 서버 세션 + 쿠키
- JWT를 `Authorization` 헤더로 보내고 브라우저 저장소(`localStorage`)에 보관
- JWT를 `HttpOnly` 쿠키에 담고 만료 시간을 짧게

## 결정

선택: "서버 세션 + 쿠키".

- 로그인하면 추측할 수 없는 무작위 세션 ID를 만들어 PostgreSQL의 세션 테이블에 저장합니다.
- 세션 ID는 쿠키로만 주고받습니다. 속성은 `__Host-` 접두사, `Secure`, `HttpOnly`, `SameSite=Lax`, `Path=/`.
- 로그아웃이 1차 범위에서 빠졌으므로(CB-D-009) 세션은 만료 시각으로 끝납니다.
- 상태를 바꾸는 요청은 `SameSite`에 더해 `Origin` 헤더를 확인해 CSRF를 막습니다.
- 브라우저에는 같은 출처로 보이도록, Next.js가 `/api` 요청을 Go 서버로 넘깁니다.

이유:

- OWASP는 웹 애플리케이션의 세션 ID를 쿠키로 주고받으라고 권하고, JWT 치트시트에서도 일반 세션 방식을 먼저 고려하라고 합니다.
- 서버 세션은 서버에서 바로 끝낼 수 있습니다. JWT는 만료 전까지 유효해, 즉시 끊으려면 차단 목록이 필요합니다.
- `HttpOnly` 쿠키는 스크립트가 읽을 수 없습니다.

### 결과

- 좋은 점: 세션 하나를 지우면 그 로그인이 즉시 끝납니다.
- 좋은 점: 인증 정보가 브라우저 스크립트에 노출되지 않습니다.
- 나쁜 점: 요청마다 세션 테이블을 조회합니다. 이 규모에서는 문제가 되지 않는다고 봅니다(측정하지 않음).
- 나쁜 점: 모바일 앱이나 외부 서비스에 API를 공개하게 되면 토큰 방식을 다시 검토해야 합니다.
- 참고: 프로젝트 오너는 Spring 기반 JWT 경험이 많습니다. 익숙함보다 즉시 무효화와 브라우저 전용이라는 조건을 우선했습니다.

## 선택지별 장단점

### JWT + `localStorage`

- 좋은 점: 서버에 세션 저장소가 필요 없습니다. 여러 서비스가 각자 검증할 수 있습니다.
- 나쁜 점: XSS가 생기면 토큰을 읽어 갈 수 있습니다. 즉시 무효화가 어렵습니다.

### JWT + `HttpOnly` 쿠키

- 좋은 점: 스크립트가 읽지 못합니다. 상태 없이 검증할 수 있습니다.
- 나쁜 점: 즉시 무효화하려면 결국 서버 조회(차단 목록)가 필요합니다. 이 서비스에서는 세션 방식보다 복잡합니다.

## 참고

- 근거 레퍼런스:
  - [OWASP Session Management Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html): 쿠키로 세션 ID 교환
  - [OWASP JSON Web Token Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/JSON_Web_Token_Cheat_Sheet): 일반 세션 방식을 먼저 고려
  - [OWASP ASVS v4.0.3 V3](https://github.com/OWASP/ASVS/blob/v4.0.3/4.0/en/0x12-V3-Session-management.md): `Secure`, `HttpOnly`, `SameSite`, `__Host-` 접두사
  - [MDN: Session management](https://developer.mozilla.org/en-US/docs/Web/Security/Authentication/Session_management)
- 자체 판단: 세션을 PostgreSQL에 저장하는 것, `Origin` 확인으로 CSRF 대응, Next.js가 `/api`를 넘기는 구성
- 관련: docs ADR-0001, docs ADR-0002
