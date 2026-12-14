---
status: proposed
date: 2026-12-15
decision-makers: 프로젝트 오너
consulted: Claude (레퍼런스 조사, 제안)
confidence: medium
---

# 프론트엔드 린트에 eslint-plugin-playwright와 eslint-plugin-better-tailwindcss를 더합니다

## 맥락과 문제

post-writing 기능에서 문장으로 둔 규칙이 두 번 지켜지지 않았습니다(`docs/specs/community-board/follow-ups.md`).

- E2E가 `waitForLoadState("networkidle")`을 썼습니다. Playwright 문서는 이 값을 DISCOURAGED로 표시하고 web assertion으로 기다리라고 합니다. 코드 리뷰도 잡지 않았습니다.
- `post-form.tsx`가 임의 값 클래스 `leading-[1.7]`을 썼습니다. `frontend/AGENTS.md`는 색, 글꼴, 간격 값만 막았고, 줄 높이는 문장에 없어 코드 리뷰에서 반려되었습니다(post-writing 코드 리뷰 1회차 D1).

예외 없이 지켜야 하는 규칙은 문장이 아니라 린터 설정으로 옮깁니다(`harness/conventions/README.md` "담지 않는 것"). docs ADR-0005는 프론트엔드 린트를 ESLint로 정했고, 플러그인은 정하지 않았습니다. 플러그인은 새 개발 의존성이므로 이 ADR로 정합니다.

## 결정 동인

- 규칙 위반을 사람이나 리뷰어가 아니라 `npm run lint`(`scripts/check.sh`, CI)가 잡을 것
- 이미 쓰는 ESLint 9 flat config에 붙일 수 있을 것
- 타입 정보가 필요한 린트(type-aware lint)를 들이지 않을 것. 설정과 실행 시간이 늘어납니다

## 검토한 선택지

- E2E: eslint-plugin-playwright / 문장 규칙만 두고 코드 리뷰에 맡김 / `@typescript-eslint/no-floating-promises`
- 임의 값: eslint-plugin-better-tailwindcss의 `no-restricted-classes` / Tailwind 설정으로 임의 값 끄기 / ESLint 기본 `no-restricted-syntax`로 문자열 검사 / 문장 규칙만 둠

## 결정

선택:

- **eslint-plugin-playwright:** `flat/recommended`를 `e2e/**`에만 적용합니다. `no-networkidle`, `missing-playwright-await`, `prefer-web-first-assertions`, `no-wait-for-navigation`이 error이고, `no-wait-for-timeout`, `no-force-option` 등은 warn입니다. `npm run lint`가 경고 없이 통과하게 유지합니다.
- **eslint-plugin-better-tailwindcss:** `no-restricted-classes` 규칙 하나만 켜고, 임의 값(`[...]`) 클래스를 error로 막습니다. 임의 variant(`[&_svg]:`, `aria-[...]:` 등)는 허용합니다. 추천 설정(`recommended`)의 다른 규칙은 켜지 않습니다.

이유:

- Playwright는 web assertion으로 기다리라고 하지만, 공식 린트 권장은 `no-floating-promises`뿐입니다. `networkidle`과 web-first assertion은 eslint-plugin-playwright(playwright-community)가 규칙으로 잡습니다. Playwright 버전 제약이 없고 peer가 ESLint `>=8.40.0`이라 지금 설정에 붙습니다.
- Tailwind v4에는 임의 값을 끄는 설정이 없습니다. `--*: initial`로 테마를 비워도 `leading-[...]` 같은 임의 값은 그대로 동작합니다. 클래스 문자열을 읽는 린트가 필요합니다.
- `no-restricted-syntax`는 문자열 리터럴만 보고, 템플릿 리터럴과 `className` 조합 함수까지 정확히 다루기 어렵습니다. better-tailwindcss는 클래스 속성과 조합 함수를 해석합니다.

### 결과

- 좋은 점: `networkidle`, 빠진 `await`, 임의 값 클래스가 `scripts/check.sh`와 CI에서 실패합니다.
- 좋은 점: `frontend/AGENTS.md`에서 "색, 글꼴, 간격 값을 코드에 직접 쓰지 않습니다" 문장을 린트로 옮겨 지울 수 있습니다.
- 나쁜 점: 개발 의존성이 두 개 늘고, 두 플러그인의 메이저 버전을 따라가야 합니다.
- 나쁜 점: 조회수가 "더 오르지 않는다"처럼 무언가가 없음을 확인하는 E2E는 web assertion으로 바꿀 수 없어, `networkidle`을 이유가 적힌 disable 주석과 함께 남깁니다.
- 나쁜 점: `@typescript-eslint/no-floating-promises`는 넣지 않습니다. 타입 정보가 필요합니다. `missing-playwright-await`가 Playwright 호출의 빠진 `await`를 대부분 잡습니다.

### 확인 방법

- `npm run lint`가 `scripts/check.sh`에서 오류와 경고 없이 통과합니다.
- `frontend/app`에 임의 값 클래스를 일부러 넣으면 `npm run lint`가 실패합니다(세팅 작업에서 확인).

## 참고

- 근거 레퍼런스:
  - [Playwright, Page waitForLoadState](https://playwright.dev/docs/api/class-page#page-wait-for-load-state): `networkidle`은 DISCOURAGED, web assertion으로 준비 상태를 확인
  - [Playwright, Best Practices "Lint your tests"](https://playwright.dev/docs/best-practices#lint-your-tests): `@typescript-eslint/no-floating-promises` 권장
  - [eslint-plugin-playwright](https://github.com/playwright-community/eslint-plugin-playwright): `flat/recommended`의 규칙과 심각도
  - [eslint-plugin-better-tailwindcss, no-restricted-classes](https://github.com/schoero/eslint-plugin-better-tailwindcss/blob/main/docs/rules/no-restricted-classes.md): 정규식으로 클래스 제한, 임의 값 예시 패턴
  - [Tailwind CSS v4, Theme variables](https://tailwindcss.com/docs/theme): 테마 변수와 임의 값
- 자체 판단: better-tailwindcss에서 `no-restricted-classes` 하나만 켜는 것, `no-floating-promises`를 이번에 넣지 않는 것
- 출처: `docs/specs/community-board/follow-ups.md`(D1, networkidle), 세팅 작업 `docs/specs/community-board/setup/plan.md` "frontend 테스트 규칙"
- 관련: docs ADR-0005
