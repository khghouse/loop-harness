---
status: accepted
date: 2026-11-27
decision-makers: 프로젝트 오너
consulted: Claude (레퍼런스 조사, 제안)
confidence: high
---

# 모노레포에 Go 백엔드와 Next.js 프론트엔드를 둡니다

## 맥락과 문제

커뮤니티 게시판(`docs/specs/community-board/spec.md`)은 웹 브라우저에서 쓰는 서비스입니다(기획서 p.2). 백엔드는 Go, 프론트엔드는 React 기반 Next.js로 만들기로 처음부터 정했습니다. 저장소를 어떻게 나누고, 런타임과 프레임워크를 어느 버전과 구성으로 쓸지 정해야 합니다.

## 검토한 선택지

- 저장소: 한 저장소에 `backend/`, `frontend/` / 백엔드와 프론트엔드를 다른 저장소로
- 백엔드 라우터: Go 표준 `net/http`의 ServeMux / chi / Gin, Echo 같은 프레임워크
- 프론트엔드 구성: `create-next-app` 권장 기본값 / 직접 구성

## 결정

선택:

- **저장소:** 한 저장소에 `backend/`(Go 모듈)와 `frontend/`(Next.js 앱)를 둡니다.
- **백엔드:** Go 1.27. 라우터는 표준 `net/http`의 ServeMux를 씁니다.
- **프론트엔드:** Next.js 16, App Router, TypeScript, Tailwind CSS. `create-next-app`의 권장 기본값으로 만듭니다.
- **Node.js:** LTS 26. 저장소 루트의 `.node-version`으로 고정하고 fnm으로 맞춥니다.

이유:

- 한 기능의 백엔드와 프론트엔드 변경, 그리고 둘이 공유하는 API 계약을 한 커밋과 한 PR로 다룰 수 있습니다. Spec Kit의 plan 템플릿도 웹 애플리케이션 구조로 `backend/`와 `frontend/`를 나란히 둡니다.
- Go 1.22부터 ServeMux가 메서드와 경로 파라미터를 지원해, 이 서비스의 CRUD 라우팅은 외부 의존성 없이 충분합니다.
- `create-next-app` 권장 기본값은 Next.js가 공식으로 권하는 구성입니다.
- Node 25는 LTS가 아닙니다.

### 결과

- 좋은 점: 외부 라우터 의존성이 없습니다.
- 좋은 점: 백엔드와 프론트엔드의 변경이 한곳에서 추적됩니다.
- 나쁜 점: ServeMux에는 라우트 그룹과 미들웨어 조합 기능이 없습니다. 필요해지면 chi로 바꾸는 ADR을 씁니다. chi는 `net/http`와 호환되어 바꾸기 쉽습니다.
- 주의: `create-next-app` 권장 기본값은 `frontend/AGENTS.md`를 만듭니다. 가장 가까운 AGENTS.md가 우선하므로, 만든 뒤 내용을 확인하고 루트 AGENTS.md와 충돌하지 않게 다듬습니다.

## 참고

- 근거 레퍼런스:
  - [Spec Kit plan-template](https://raw.githubusercontent.com/github/spec-kit/main/templates/plan-template.md): 웹 애플리케이션 구조
  - [Next.js create-next-app](https://nextjs.org/docs/app/api-reference/cli/create-next-app): 권장 기본값
  - [Go Web Frameworks in 2026 (glukhov)](https://glukhov.org/app-architecture/api-architecture/go-web-frameworks-stdlib-chi-gin-echo-fiber/), [Encore: chi alternatives](https://encore.dev/articles/chi-alternatives): 표준 ServeMux와 chi 비교 (블로그, 벤더 글)
  - [Node.js 릴리스 목록](https://nodejs.org/dist/index.json): 26이 LTS (Lithium), 2026-11-27 확인
- 관련: docs ADR-0004, 기술 스택 문서 `docs/tech-stack.md` (작성 예정)
